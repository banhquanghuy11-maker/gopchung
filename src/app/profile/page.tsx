import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import {
  ProfileWorkspace,
  type ProfileGoalSummary,
  type ProfileRecentEntry,
} from "@/components/profile/profile-workspace";
import { computeContributionBadges } from "@/lib/badges";
import { resolveEntryType } from "@/lib/finance/goalHelpers";
import type {
  GoalMemberRole,
  GoalRow,
  LedgerEntryRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";
import { syncGoogleAvatarIfMissing } from "@/utils/supabase/syncAvatar";

export const metadata: Metadata = {
  title: "Tài khoản cá nhân",
};

function ProfileSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <div className="h-16 border-b border-border bg-white/80" />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 space-y-5 animate-pulse">
        <div className="h-48 rounded-3xl bg-slate-200/70" />
        <div className="h-36 rounded-2xl bg-slate-200/70" />
        <div className="h-64 rounded-2xl bg-slate-200/70" />
      </main>
    </div>
  );
}

async function ProfileContent() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const [{ data: profile }, { data: memberships }, { data: myEntries }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, avatar_url, nickname, bio")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("goal_members")
        .select("goal_id, role")
        .eq("user_id", user.id),
      supabase
        .from("ledger_entries")
        .select(
          "id, goal_id, amount, status, entry_type, type, transaction_date, note"
        )
        .eq("user_id", user.id)
        .order("transaction_date", { ascending: false }),
    ]);

  const syncedAvatarUrl = await syncGoogleAvatarIfMissing(
    supabase,
    user,
    profile?.avatar_url
  );

  const memberRows = memberships ?? [];
  const goalIds = memberRows.map((m) => m.goal_id);
  const roleByGoalId = new Map<string, GoalMemberRole>();
  let isOwnerOfAnyGoal = false;

  for (const m of memberRows) {
    const role = m.role as GoalMemberRole;
    roleByGoalId.set(m.goal_id, role);
    if (role === "OWNER") {
      isOwnerOfAnyGoal = true;
    }
  }

  const typedEntries = ((myEntries ?? []) as Array<
    Pick<
      LedgerEntryRow,
      | "id"
      | "goal_id"
      | "amount"
      | "status"
      | "entry_type"
      | "type"
      | "transaction_date"
      | "note"
    >
  >).map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  let goalsData: Array<
    Pick<GoalRow, "id" | "name" | "category" | "cover_image">
  > = [];
  if (goalIds.length > 0) {
    const { data } = await supabase
      .from("goals")
      .select("id, name, category, cover_image")
      .in("id", goalIds);
    goalsData = (data ?? []) as Array<
      Pick<GoalRow, "id" | "name" | "category" | "cover_image">
    >;
  }

  const goalNameMap = new Map<string, string>();
  const contributedByGoal = new Map<string, number>();

  for (const e of typedEntries) {
    if (e.status === "VERIFIED" && resolveEntryType(e) === "CONTRIBUTION") {
      contributedByGoal.set(
        e.goal_id,
        (contributedByGoal.get(e.goal_id) ?? 0) + e.amount
      );
    }
  }

  const goalSummaries: ProfileGoalSummary[] = goalsData.map((g) => {
    goalNameMap.set(g.id, g.name);
    return {
      goalId: g.id,
      name: g.name,
      category: g.category,
      coverImage: g.cover_image,
      role: roleByGoalId.get(g.id) ?? "MEMBER",
      contributedTotal: contributedByGoal.get(g.id) ?? 0,
    };
  });

  const recentEntries: ProfileRecentEntry[] = typedEntries
    .filter((e) => resolveEntryType(e) === "CONTRIBUTION")
    .slice(0, 15)
    .map((e) => ({
      id: e.id,
      goalId: e.goal_id,
      goalName: goalNameMap.get(e.goal_id) ?? "Quỹ gia đình",
      amount: e.amount,
      status: e.status,
      transactionDate: e.transaction_date,
      note: e.note,
    }));

  const stats = computeContributionBadges({
    entries: typedEntries,
    isOwnerOfAnyGoal,
  });

  const fullName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    "";
  const displayName = fullName || user.email || "Bạn";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <AppNav
        userId={user.id}
        displayName={displayName}
        avatarUrl={syncedAvatarUrl}
      />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 pb-24 md:pb-10">
        <ProfileWorkspace
          userId={user.id}
          email={user.email ?? ""}
          initialFullName={fullName}
          initialNickname={
            typeof profile?.nickname === "string" ? profile.nickname : ""
          }
          initialBio={typeof profile?.bio === "string" ? profile.bio : ""}
          initialAvatarUrl={syncedAvatarUrl}
          stats={stats}
          goals={goalSummaries}
          recentEntries={recentEntries}
        />
      </main>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
