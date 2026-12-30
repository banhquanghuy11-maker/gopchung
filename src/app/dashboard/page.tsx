import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { AppNav } from "@/components/app-nav";
import { CreateGoalDialog } from "@/components/dashboard/create-goal-dialog";
import { JoinGoalDialog } from "@/components/dashboard/join-goal-dialog";
import {
  DashboardGoalGrid,
  type DashboardGoalCardItem,
} from "@/components/dashboard/dashboard-goal-grid";
import { SavingsInsight } from "@/components/SavingsInsight";
import {
  computeVerifiedBalance,
  resolveEntryType,
  toMonthYear,
} from "@/lib/finance/goalHelpers";
import { calculateMonthlyStreak } from "@/lib/motivation";
import type {
  GoalMemberRole,
  GoalRow,
  LedgerEntryRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";
import { syncGoogleAvatarIfMissing } from "@/utils/supabase/syncAvatar";

export const metadata: Metadata = {
  title: "Quỹ gia đình",
};

function DashboardSkeleton() {
  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950">
      <div className="h-16 border-b border-border bg-white/80 dark:bg-slate-900/80" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-6 animate-pulse">
        <div className="space-y-3">
          <div className="h-8 w-48 rounded-xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-80 max-w-full rounded-lg bg-slate-200/80 dark:bg-slate-800/70" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl pt-1">
            <div className="h-12 rounded-xl bg-slate-200 dark:bg-slate-800" />
            <div className="h-12 rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
        <div className="h-10 w-72 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800" />
              <div className="p-4 flex items-center justify-between">
                <div className="space-y-2">
                  <div className="h-5 w-36 rounded-lg bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-28 rounded-md bg-slate-200/80 dark:bg-slate-800/70" />
                </div>
                <div className="h-5 w-16 rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

async function DashboardContent() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", user.id)
    .maybeSingle();

  const avatarUrl = await syncGoogleAvatarIfMissing(
    supabase,
    user,
    profile?.avatar_url
  );

  const displayName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    user.email ||
    "bạn";

  const { data: memberships, error: membershipError } = await supabase
    .from("goal_members")
    .select("goal_id, role")
    .eq("user_id", user.id);

  const roleByGoalId = new Map<string, GoalMemberRole>();
  const goalIds: string[] = [];

  for (const row of memberships ?? []) {
    roleByGoalId.set(row.goal_id, row.role as GoalMemberRole);
    goalIds.push(row.goal_id);
  }

  let goals: GoalRow[] = [];
  const verifiedByGoal = new Map<string, number>();
  const pendingCountByGoal = new Map<string, number>();
  const contributedThisMonthGoals = new Set<string>();
  const myContributionEntries: Array<
    Pick<
      LedgerEntryRow,
      "amount" | "status" | "entry_type" | "type" | "transaction_date"
    >
  > = [];
  const currentMonthYear = toMonthYear(new Date());
  let queryError: string | null = membershipError?.message ?? null;

  if (goalIds.length > 0) {
    const [{ data: goalData, error: gError }, { data: ledgerData, error: lError }] =
      await Promise.all([
        supabase
          .from("goals")
          .select(
            "id, name, description, target_amount, inflation_rate, expected_yield_rate, start_date, invite_code, status, created_by, bank_bin, bank_name, bank_account_no, bank_account_name, category, cover_image, reminder_day"
          )
          .in("id", goalIds)
          .order("start_date", { ascending: false }),
        supabase
          .from("ledger_entries")
          .select(
            "goal_id, user_id, amount, status, entry_type, type, transaction_date"
          )
          .in("goal_id", goalIds),
      ]);

    if (gError) {
      queryError = gError.message;
    } else {
      goals = (goalData ?? []) as GoalRow[];
    }

    if (!lError && ledgerData) {
      const grouped = new Map<
        string,
        Array<Pick<LedgerEntryRow, "amount" | "status" | "entry_type" | "type">>
      >();
      for (const entry of ledgerData) {
        const list = grouped.get(entry.goal_id) ?? [];
        list.push({
          amount: Number(entry.amount),
          status: entry.status,
          entry_type: entry.entry_type,
          type: entry.type,
        });
        grouped.set(entry.goal_id, list);

        if (entry.status === "PENDING") {
          pendingCountByGoal.set(
            entry.goal_id,
            (pendingCountByGoal.get(entry.goal_id) ?? 0) + 1
          );
        }

        if (
          entry.user_id === user.id &&
          resolveEntryType(entry) === "CONTRIBUTION" &&
          entry.status !== "REJECTED"
        ) {
          myContributionEntries.push({
            amount: Number(entry.amount),
            status: entry.status,
            entry_type: entry.entry_type,
            type: entry.type,
            transaction_date: entry.transaction_date,
          });
          if (String(entry.transaction_date).slice(0, 7) === currentMonthYear) {
            contributedThisMonthGoals.add(entry.goal_id);
          }
        }
      }
      for (const [gId, entries] of grouped.entries()) {
        verifiedByGoal.set(gId, computeVerifiedBalance(entries));
      }
    }
  }

  const activeGoals = goals.filter((g) => g.status !== "ARCHIVED");
  const reminderGoal = activeGoals.find(
    (g) => !contributedThisMonthGoals.has(g.id)
  );
  const monthlyStreak = calculateMonthlyStreak(
    myContributionEntries,
    new Date()
  );

  const cardItems: DashboardGoalCardItem[] = goals.map((goal) => ({
    goal,
    role: roleByGoalId.get(goal.id) ?? "MEMBER",
    verified: verifiedByGoal.get(goal.id) ?? 0,
    pendingCount: pendingCountByGoal.get(goal.id) ?? 0,
  }));

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950">
      <AppNav userId={user.id} displayName={displayName} avatarUrl={avatarUrl} />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10 space-y-6">
        <section className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Chào {displayName}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              Chọn một ước mơ để xem ai đã góp bao nhiêu, hoặc tạo quỹ mới cho
              cả nhà.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3 max-w-xl">
            <CreateGoalDialog fullWidth />
            <JoinGoalDialog fullWidth />
          </div>

          <SavingsInsight
            context="dashboard"
            seed="dashboard"
            goalName={reminderGoal?.name}
            reminderDay={reminderGoal?.reminder_day ?? null}
            hasContributedThisMonth={!reminderGoal}
            streak={monthlyStreak}
          />
        </section>

        {queryError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive flex items-start gap-2.5">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>Không tải được danh sách quỹ: {queryError}</span>
          </div>
        )}

        <DashboardGoalGrid items={cardItems} />
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
