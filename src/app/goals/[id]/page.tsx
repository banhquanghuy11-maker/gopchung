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
import {
  computeGoalFinancials,
  computeMonthlyGrowthAndForecast,
  computeVerifiedByMember,
  getActiveCommitmentForMonth,
  toMonthYear,
} from "@/lib/finance/goalHelpers";
import {
  type ContributionPhaseRow,
  type EntryReactionRow,
  type GoalMemberRole,
  type GoalMilestoneRow,
  type GoalRow,
  type LedgerEntryRow,
  type ProfileRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";
import { syncGoogleAvatarIfMissing } from "@/utils/supabase/syncAvatar";

export const metadata: Metadata = {
  title: "Chi tiết quỹ",
};

function GoalDetailSkeleton() {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <div className="h-14 sm:h-16 border-b border-border bg-background/85" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-5 animate-pulse">
        <div className="h-4 w-36 rounded-lg bg-muted" />
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="h-48 sm:h-64 bg-muted" />
          <div className="p-5 space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div className="h-9 w-52 max-w-full rounded-lg bg-muted" />
              <div className="h-6 w-20 rounded-lg bg-muted" />
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted" />
            <div className="flex gap-2.5">
              <div className="h-12 flex-1 rounded-xl bg-muted" />
              <div className="h-12 w-28 rounded-xl bg-muted" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="h-24 rounded-xl bg-card border border-border" />
          <div className="h-24 rounded-xl bg-card border border-border" />
          <div className="h-24 rounded-xl bg-card border border-border" />
          <div className="h-24 rounded-xl bg-card border border-border" />
        </div>
        <div className="h-56 rounded-2xl bg-card border border-border" />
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
    { data: milestoneData },
  ] = await Promise.all([
    supabase
      .from("goals")
      .select(
        "id, name, description, target_amount, inflation_rate, expected_yield_rate, start_date, invite_code, status, created_by, bank_bin, bank_name, bank_account_no, bank_account_name, category, cover_image, reminder_day"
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
        "id, goal_id, user_id, amount, type, entry_type, status, receipt_url, note, transaction_date, reference_entry_id, idempotency_key, verified_by, verified_at"
      )
      .eq("goal_id", goalId)
      .order("transaction_date", { ascending: false }),
    supabase
      .from("goal_milestones")
      .select("id, goal_id, title, target_amount, sort_order")
      .eq("goal_id", goalId)
      .order("sort_order", { ascending: true })
      .order("target_amount", { ascending: true }),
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
  const milestones = ((milestoneData ?? []) as GoalMilestoneRow[])
    .map((m) => ({
      ...m,
      target_amount: Number(m.target_amount),
      sort_order: Number(m.sort_order ?? 0),
    }))
    .sort((a, b) => a.target_amount - b.target_amount);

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
      .select("id, full_name, avatar_url, nickname, bio")
      .in("id", userIds);
    profiles = (profileData ?? []) as ProfileRow[];
  }

  let reactions: EntryReactionRow[] = [];
  const entryIds = entries.map((e) => e.id);
  if (entryIds.length > 0) {
    const { data: reactionData } = await supabase
      .from("entry_reactions")
      .select("id, entry_id, user_id, emoji")
      .in("entry_id", entryIds);
    reactions = (reactionData ?? []) as EntryReactionRow[];
  }

  const profileMap = new Map<string, ProfileRow>();
  for (const p of profiles) {
    profileMap.set(p.id, p);
  }

  const mySyncedAvatar = await syncGoogleAvatarIfMissing(
    supabase,
    user,
    profileMap.get(user.id)?.avatar_url
  );
  if (mySyncedAvatar && profileMap.has(user.id)) {
    const me = profileMap.get(user.id)!;
    profileMap.set(user.id, { ...me, avatar_url: mySyncedAvatar });
  }

  const memberNames: Record<string, string> = {};
  const memberAvatars: Record<string, string | null> = {};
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
    memberAvatars[uid] = p?.avatar_url ?? (uid === user.id ? mySyncedAvatar : null);
  }

  const financials = computeGoalFinancials(entries);
  const verifiedBalance = financials.currentBalance;
  const verifiedByMember = computeVerifiedByMember(entries);
  const monthlyForecast = computeMonthlyGrowthAndForecast(
    entries,
    Number(goal.target_amount),
    verifiedBalance,
    new Date()
  );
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

      const profile = profileMap.get(m.user_id);
      return {
        userId: m.user_id,
        role: m.role as GoalMemberRole,
        fullName: memberNames[m.user_id] ?? "Thành viên",
        avatarUrl: memberAvatars[m.user_id] ?? null,
        nickname: profile?.nickname?.trim() || null,
        bio: profile?.bio?.trim() || null,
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
    <div className="min-h-dvh flex flex-col bg-background">
      <AppNav
        userId={user.id}
        displayName={displayName}
        avatarUrl={memberAvatars[user.id] ?? null}
      />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12 space-y-5">
        <div className="space-y-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-4" />
            Về danh sách quỹ
          </Link>
          <p className="border-l-2 border-l-accent-gold pl-3 py-0.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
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
          financials={financials}
          milestones={milestones}
          monthlyForecast={monthlyForecast}
          entries={entries}
          members={members}
          memberNames={memberNames}
          memberAvatars={memberAvatars}
          initialReactions={reactions}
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
