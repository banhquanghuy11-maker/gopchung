import { NextResponse, connection } from "next/server";
import { logAdminAction, requireAdminApi } from "@/lib/adminAuth";
import {
  getVietnamDateParts,
  selectMembersToRemind,
} from "@/lib/monthlyReminders";
import type { GoalMemberRole, LedgerEntryRow } from "@/types/database";

/**
 * Chạy thử kiểm tra nhắc quỹ (dry-run) phía server dành riêng cho Admin.
 * Tuyệt đối không lộ CRON_SECRET ra client và không ghi DB hay bắn thông báo thật.
 */
export async function POST() {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient, user } = auth;
  const { day, periodMonth } = getVietnamDateParts(new Date());

  const { data: matchedGoalsRaw, error } = await adminClient
    .from("goals")
    .select("id, name, target_amount, status, reminder_day")
    .eq("reminder_day", day)
    .eq("status", "ACTIVE");

  if (error) {
    return NextResponse.json(
      { error: "Không chạy được kiểm tra nhắc quỹ." },
      { status: 500 }
    );
  }

  const matchedGoals = matchedGoalsRaw ?? [];
  let wouldSend = 0;
  let skipped = 0;
  const details: Array<{
    goalId: string;
    goalName: string;
    skipReason: string | null;
    candidates: number;
  }> = [];

  for (const goal of matchedGoals) {
    const [{ data: membersData }, { data: entriesData }, { data: logsData }] =
      await Promise.all([
        adminClient
          .from("goal_members")
          .select("user_id, role")
          .eq("goal_id", goal.id),
        adminClient
          .from("ledger_entries")
          .select("user_id, amount, status, entry_type, type, transaction_date")
          .eq("goal_id", goal.id),
        adminClient
          .from("goal_reminder_logs")
          .select("user_id")
          .eq("goal_id", goal.id)
          .eq("period_month", periodMonth),
      ]);

    const selection = selectMembersToRemind({
      goalStatus: goal.status,
      targetAmount: Number(goal.target_amount),
      entries: ((entriesData ?? []) as Array<
        Pick<
          LedgerEntryRow,
          "user_id" | "amount" | "status" | "entry_type" | "type" | "transaction_date"
        >
      >).map((e) => ({ ...e, amount: Number(e.amount) })),
      members: (membersData ?? []) as Array<{
        user_id: string;
        role: GoalMemberRole;
      }>,
      periodMonth,
      alreadyLoggedUserIds: (logsData ?? []).map((r) => String(r.user_id)),
    });

    skipped +=
      selection.skippedAlreadyContributed + selection.skippedAlreadyLogged;
    if (!selection.skipReason) {
      wouldSend += selection.userIdsToRemind.length;
    }

    details.push({
      goalId: goal.id,
      goalName: goal.name,
      skipReason: selection.skipReason,
      candidates: selection.userIdsToRemind.length,
    });
  }

  await logAdminAction({
    adminId: user.id,
    action: "REMINDER_DRY_RUN",
    targetType: "system",
    metadata: { day, periodMonth, matchedGoals: matchedGoals.length, wouldSend },
  });

  return NextResponse.json({
    ok: true,
    dryRun: true,
    periodMonth,
    day,
    matchedGoals: matchedGoals.length,
    wouldSend,
    skipped,
    details,
  });
}
