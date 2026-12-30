import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { SimpleBudgetView } from "@/components/budget/simple-budget-view";
import { calculateDailyBudget } from "@/lib/finance/calculateDailyBudget";
import {
  getActiveCommitmentForMonth,
  getMonthDateBounds,
  toMonthYear,
} from "@/lib/finance/goalHelpers";
import type {
  ContributionPhaseRow,
  DailyExpenseRow,
  GoalRow,
  PersonalBudgetRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Chi tiêu của tôi",
};

function BudgetSkeleton() {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="h-14 sm:h-16 border-b border-border bg-background/85" />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 space-y-6 animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-52 rounded-xl bg-muted" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-muted/70" />
        </div>
        <div className="h-48 rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="h-4 w-44 rounded-lg bg-muted" />
          <div className="h-12 w-56 rounded-xl bg-muted" />
          <div className="h-1.5 w-full rounded-full bg-muted" />
          <div className="h-4 w-64 max-w-full rounded-lg bg-muted/70" />
        </div>
        <div className="h-48 rounded-2xl border border-border bg-card p-5 space-y-4">
          <div className="h-5 w-48 rounded-lg bg-muted" />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="h-11 rounded-xl bg-muted" />
            <div className="h-11 rounded-xl bg-muted" />
            <div className="h-11 rounded-xl bg-muted" />
          </div>
        </div>
        <div className="h-56 rounded-2xl border border-border bg-card p-5 space-y-3">
          <div className="h-5 w-52 rounded-lg bg-muted" />
          <div className="h-12 rounded-xl bg-muted" />
          <div className="h-12 rounded-lg bg-muted/70" />
          <div className="h-12 rounded-lg bg-muted/70" />
        </div>
      </main>
    </div>
  );
}

async function BudgetContent() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/budget");
  }

  const now = new Date();
  const currentMonthYear = toMonthYear(now);
  const { start, endExclusive } = getMonthDateBounds(currentMonthYear);

  const [
    { data: profile },
    { data: budgetRow },
    { data: expenseRows },
    { data: memberships },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("personal_budgets")
      .select("id, user_id, month_year, monthly_income, fixed_expenses")
      .eq("user_id", user.id)
      .eq("month_year", currentMonthYear)
      .maybeSingle(),
    supabase
      .from("daily_expenses")
      .select("id, user_id, amount, category, note, spent_at")
      .eq("user_id", user.id)
      .gte("spent_at", start)
      .lt("spent_at", endExclusive)
      .order("spent_at", { ascending: false }),
    supabase
      .from("goal_members")
      .select("goal_id")
      .eq("user_id", user.id),
  ]);

  const goalIds = (memberships ?? []).map((m) => m.goal_id);
  let totalGoalCommitments = 0;
  let firstGoalId: string | undefined;

  if (goalIds.length > 0) {
    const [{ data: activeGoals }, { data: myPhases }] = await Promise.all([
      supabase
        .from("goals")
        .select("id, start_date, status")
        .in("id", goalIds)
        .eq("status", "ACTIVE"),
      supabase
        .from("contribution_phases")
        .select(
          "id, goal_id, user_id, label, start_month, end_month, monthly_amount"
        )
        .eq("user_id", user.id)
        .in("goal_id", goalIds),
    ]);

    const typedGoals = (activeGoals ?? []) as Array<
      Pick<GoalRow, "id" | "start_date" | "status">
    >;
    const typedPhases = (myPhases ?? []) as ContributionPhaseRow[];
    firstGoalId = typedGoals[0]?.id;

    for (const goal of typedGoals) {
      const phasesForGoal = typedPhases.filter((p) => p.goal_id === goal.id);
      const activeMonthly = getActiveCommitmentForMonth(
        phasesForGoal,
        goal.start_date,
        currentMonthYear
      );
      const fallbackMonthly =
        phasesForGoal.length > 0
          ? Number(
              (
                phasesForGoal.find((p) => p.end_month === null) ??
                phasesForGoal[0]
              ).monthly_amount
            )
          : 0;
      totalGoalCommitments += activeMonthly > 0 ? activeMonthly : fallbackMonthly;
    }
  }

  const budget = budgetRow as PersonalBudgetRow | null;
  const monthlyIncome = Number(budget?.monthly_income ?? 0);
  const fixedExpenses = Number(budget?.fixed_expenses ?? 0);

  const expenses = ((expenseRows ?? []) as DailyExpenseRow[]).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));
  const spentThisMonth = expenses.reduce((sum, e) => sum + e.amount, 0);

  const budgetResult = calculateDailyBudget({
    monthlyIncome,
    fixedExpenses,
    goalCommitments: totalGoalCommitments,
    spentThisMonth,
    today: now,
  });

  const displayName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    user.email ||
    "Bạn";

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <AppNav
        userId={user.id}
        displayName={displayName}
        avatarUrl={profile?.avatar_url ?? null}
      />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 sm:py-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 space-y-6">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
            Chi tiêu của tôi
          </h1>
          <p className="text-sm text-muted-foreground">
            Sổ theo dõi riêng tư giúp bạn cân đối hạn mức chi tiêu mỗi ngày.
          </p>
        </div>

        <SimpleBudgetView
          monthYear={currentMonthYear}
          initialIncome={monthlyIncome}
          initialFixed={fixedExpenses}
          goalCommitments={totalGoalCommitments}
          spentThisMonth={spentThisMonth}
          expenses={expenses}
          budgetResult={budgetResult}
          firstGoalId={firstGoalId}
        />
      </main>
    </div>
  );
}

export default function BudgetPage() {
  return (
    <Suspense fallback={<BudgetSkeleton />}>
      <BudgetContent />
    </Suspense>
  );
}
