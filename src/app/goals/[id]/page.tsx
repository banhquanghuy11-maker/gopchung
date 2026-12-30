import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppNav } from "@/components/app-nav";
import {
  SimpleGoalView,
  type SimpleMemberCardData,
} from "@/components/goals/simple-goal-view";
import { Badge } from "@/components/ui/badge";
import {
  computeVerifiedBalance,
  computeVerifiedByMember,
  getActiveCommitmentForMonth,
  toMonthYear,
} from "@/lib/finance/goalHelpers";
import {
  ROLE_LABELS,
  type ContributionPhaseRow,
  type GoalMemberRole,
  type GoalRow,
  type LedgerEntryRow,
  type ProfileRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Chi tiết quỹ — GopChung",
};

function GoalDetailSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="h-16 border-b border-border bg-background/80" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-5 animate-pulse">
        <div className="h-44 rounded-2xl bg-muted/60" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="h-40 rounded-2xl bg-muted/60" />
          <div className="h-40 rounded-2xl bg-muted/60" />
        </div>
        <div className="h-56 rounded-2xl bg-muted/60" />
      </main>
    </div>
  );
}

async function GoalDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: goalId } = await params;

  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/goals/${goalId}`)}`);
  }

  const { data: myMembership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!myMembership) {
    notFound();
  }

  const currentUserRole = myMembership.role as GoalMemberRole;

  const [
    { data: goalData },
    { data: memberData },
    { data: phaseData },
    { data: ledgerData },
  ] = await Promise.all([
    supabase
      .from("goals")
      .select(
        "id, name, description, target_amount, inflation_rate, expected_yield_rate, start_date, invite_code, status, created_by, bank_bin, bank_name, bank_account_no, bank_account_name"
      )
      .eq("id", goalId)
      .maybeSingle(),
    supabase
      .from("goal_members")
      .select("goal_id, user_id, role")
      .eq("goal_id", goalId),
    supabase
      .from("contribution_phases")
      .select(
        "id, goal_id, user_id, label, start_month, end_month, monthly_amount"
      )
      .eq("goal_id", goalId)
      .order("start_month", { ascending: true }),
    supabase
      .from("ledger_entries")
      .select(
        "id, goal_id, user_id, amount, type, status, receipt_url, note, transaction_date, reference_entry_id, idempotency_key, verified_by, verified_at"
      )
      .eq("goal_id", goalId)
      .order("transaction_date", { ascending: false }),
  ]);

  if (!goalData) {
    notFound();
  }

  const goal = goalData as GoalRow;
  const rawMembers = memberData ?? [];
  const phases = (phaseData ?? []) as ContributionPhaseRow[];
  const entries = ((ledgerData ?? []) as LedgerEntryRow[]).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  const userIds = Array.from(
    new Set([
      ...rawMembers.map((m) => m.user_id),
      ...entries.map((e) => e.user_id),
    ])
  );

  let profiles: ProfileRow[] = [];
  if (userIds.length > 0) {
    const { data: profileData } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .in("id", userIds);
    profiles = (profileData ?? []) as ProfileRow[];
  }

  const profileMap = new Map<string, ProfileRow>();
  for (const p of profiles) {
    profileMap.set(p.id, p);
  }

  const memberNames: Record<string, string> = {};
  for (const uid of userIds) {
    const p = profileMap.get(uid);
    const fallbackName =
      uid === user.id
        ? (typeof user.user_metadata?.full_name === "string" &&
            user.user_metadata.full_name.trim()) ||
          user.email ||
          "Bạn"
        : `Thành viên (${uid.slice(0, 6)})`;
    memberNames[uid] = p?.full_name?.trim() || fallbackName;
  }

  const verifiedBalance = computeVerifiedBalance(entries);
  const verifiedByMember = computeVerifiedByMember(entries);
  const currentMonthYear = toMonthYear(new Date());

  const members: SimpleMemberCardData[] = rawMembers
    .map((m) => {
      const userPhases = phases.filter((p) => p.user_id === m.user_id);
      const activeMonthly = getActiveCommitmentForMonth(
        userPhases,
        goal.start_date,
        currentMonthYear
      );
      // Fallback sang mức góp mở đầu tiên nếu quỹ mới bắt đầu ở tháng tương lai
      const fallbackMonthly =
        userPhases.length > 0
          ? Number(
              (
                userPhases.find((p) => p.end_month === null) ?? userPhases[0]
              ).monthly_amount
            )
          : 0;

      return {
        userId: m.user_id,
        role: m.role as GoalMemberRole,
        fullName: memberNames[m.user_id] ?? "Thành viên",
        avatarUrl: profileMap.get(m.user_id)?.avatar_url ?? null,
        verifiedTotal: verifiedByMember[m.user_id] ?? 0,
        monthlyTarget: activeMonthly > 0 ? activeMonthly : fallbackMonthly,
      };
    })
    .sort((a, b) => {
      const rank: Record<GoalMemberRole, number> = {
        OWNER: 0,
        TREASURER: 1,
        MEMBER: 2,
        VIEWER: 3,
      };
      return rank[a.role] - rank[b.role];
    });

  const displayName = memberNames[user.id] ?? user.email ?? "Bạn";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav displayName={displayName} />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 pb-24 md:pb-10 space-y-5">
        <div className="space-y-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-4" />
            Về danh sách quỹ
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {goal.name}
            </h1>
            <Badge
              variant={currentUserRole === "OWNER" ? "default" : "secondary"}
              className="text-xs font-semibold"
            >
              {ROLE_LABELS[currentUserRole]}
            </Badge>
          </div>
          {goal.description && (
            <p className="text-sm text-muted-foreground">{goal.description}</p>
          )}
          <p className="text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 rounded-xl px-3.5 py-2 leading-relaxed">
            CoNest là sổ theo dõi minh bạch — tiền thật chuyển thẳng vào tài
            khoản ngân hàng do gia đình tự giữ, ứng dụng không giữ tiền hộ.
          </p>
        </div>

        <SimpleGoalView
          goal={goal}
          currentUserId={user.id}
          currentUserName={displayName}
          currentUserRole={currentUserRole}
          verifiedBalance={verifiedBalance}
          entries={entries}
          members={members}
          memberNames={memberNames}
        />
      </main>
    </div>
  );
}

export default function GoalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<GoalDetailSkeleton />}>
      <GoalDetailContent params={params} />
    </Suspense>
  );
}
