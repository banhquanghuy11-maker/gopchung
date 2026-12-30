import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { AppNav } from "@/components/app-nav";
import { AnimatedMoney } from "@/components/AnimatedMoney";
import { Money } from "@/components/PrivacyProvider";
import { CreateGoalDialog } from "@/components/dashboard/create-goal-dialog";
import { JoinGoalDialog } from "@/components/dashboard/join-goal-dialog";
import {
  DashboardGoalGrid,
  type DashboardGoalCardItem,
} from "@/components/dashboard/dashboard-goal-grid";
import { SavingsInsight } from "@/components/SavingsInsight";
import {
  computeProgressPercent,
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
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="h-14 sm:h-16 border-b border-border bg-background/85" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-7 space-y-6 animate-pulse">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="h-8 w-48 rounded-xl bg-muted" />
            <div className="h-4 w-72 max-w-full rounded-lg bg-muted/70" />
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-2.5">
            <div className="h-11 sm:w-36 rounded-xl bg-muted" />
            <div className="h-11 sm:w-40 rounded-xl bg-muted" />
          </div>
        </div>
        <div className="h-44 sm:h-48 rounded-2xl bg-muted" />
        <div className="h-12 rounded-xl bg-muted/70" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="aspect-[16/9] bg-muted" />
              <div className="p-4 space-y-3">
                <div className="h-5 w-44 rounded-lg bg-muted" />
                <div className="h-1 w-full rounded-full bg-muted" />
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
  const totalActiveBalance = activeGoals.reduce(
    (sum, goal) => sum + Math.max(0, verifiedByGoal.get(goal.id) ?? 0),
    0
  );
  const totalActiveTarget = activeGoals.reduce(
    (sum, goal) => sum + Math.max(0, Number(goal.target_amount) || 0),
    0
  );
  const overallPercent = computeProgressPercent(
    totalActiveBalance,
    totalActiveTarget
  );
  const clampedOverallPercent = Math.min(100, Math.max(0, overallPercent));
  const totalActivePending = activeGoals.reduce(
    (sum, goal) => sum + (pendingCountByGoal.get(goal.id) ?? 0),
    0
  );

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
    <div className="min-h-dvh flex flex-col bg-background">
      <AppNav userId={user.id} displayName={displayName} avatarUrl={avatarUrl} />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 space-y-6 sm:space-y-8">
        <section className="space-y-5">
          {/* Lời chào tối giản + Hành động nhanh */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
                Chào {displayName}
              </h1>
              <p className="text-sm text-muted-foreground">
                Sổ tích lũy chung của gia đình bạn.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              <CreateGoalDialog fullWidth />
              <JoinGoalDialog fullWidth />
            </div>
          </div>

          {/* Thẻ Tài sản chung (Hero Balance Card) kiểu sổ gia sản */}
          <div className="relative overflow-hidden rounded-2xl border border-[#B88A44]/35 dark:border-[#D4A962]/25 bg-[#134E3A] dark:bg-[#16362B] text-[#FAF8F4] p-5 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,169,98,0.2),transparent_58%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4A962]/65 to-transparent"
            />

            <div className="relative space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FAF8F4]/80">
                  <span
                    aria-hidden="true"
                    className="h-px w-4 bg-[#D4A962]"
                  />
                  Tổng tích lũy cả nhà
                </p>

                <div className="flex items-center gap-2.5 text-xs text-[#FAF8F4]/75 tabular-nums">
                  <span>{activeGoals.length} quỹ đang góp</span>
                  {totalActivePending > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-[#D4A962] font-medium">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-[#D4A962]"
                      />
                      {totalActivePending} chờ duyệt
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-display text-3xl sm:text-5xl font-semibold tracking-[-0.02em] text-[#FAF8F4] tabular-nums leading-none">
                  <AnimatedMoney amount={totalActiveBalance} />
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm tabular-nums">
                  <p className="text-[#FAF8F4]/75 truncate">
                    {totalActiveTarget > 0 ? (
                      <>
                        Mục tiêu chung{" "}
                        <span className="font-medium text-[#FAF8F4]">
                          <Money amount={totalActiveTarget} />
                        </span>
                      </>
                    ) : (
                      "Tạo quỹ đầu tiên để cùng gia đình bắt đầu tích lũy"
                    )}
                  </p>
                  {totalActiveTarget > 0 && (
                    <span className="font-semibold text-[#D4A962] shrink-0">
                      {overallPercent.toLocaleString("vi-VN")}%
                    </span>
                  )}
                </div>

                <div className="h-[3px] w-full rounded-full bg-[#FAF8F4]/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#D4A962] transition-all duration-500"
                    style={{ width: `${clampedOverallPercent}%` }}
                  />
                </div>
              </div>
            </div>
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
