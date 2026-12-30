import { NextResponse } from "next/server";
import { connection } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import {
  buildReminderMessage,
  getVietnamDateParts,
  selectMembersToRemind,
  verifyBearerSecret,
} from "@/lib/monthlyReminders";
import { sendPushToUsers } from "@/lib/webPush";
import type { GoalMemberRole, LedgerEntryRow } from "@/types/database";

interface GoalReminderRow {
  id: string;
  name: string;
  target_amount: number;
  status: string;
  reminder_day: number | null;
}

export async function POST(request: Request) {
  await connection();

  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "Chưa cấu hình CRON_SECRET trên máy chủ." },
      { status: 500 }
    );
  }

  if (
    !verifyBearerSecret(request.headers.get("authorization"), expectedSecret)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = getSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: "Chưa cấu hình SUPABASE_SECRET_KEY trên máy chủ." },
      { status: 500 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    dryRun?: boolean;
  } | null;
  const dryRun = Boolean(body?.dryRun);

  const { day, periodMonth } = getVietnamDateParts(new Date());

  const { data: matchedGoalsRaw, error: goalsError } = await admin
    .from("goals")
    .select("id, name, target_amount, status, reminder_day")
    .eq("reminder_day", day)
    .eq("status", "ACTIVE");

  if (goalsError) {
    return NextResponse.json(
      { error: `Lỗi truy vấn quỹ: ${goalsError.message}` },
      { status: 500 }
    );
  }

  const matchedGoals = (matchedGoalsRaw ?? []) as GoalReminderRow[];
  if (matchedGoals.length === 0) {
    return NextResponse.json({
      ok: true,
      dryRun,
      periodMonth,
      day,
      matchedGoals: 0,
      sent: 0,
      skipped: 0,
      pushSent: 0,
      pushRemoved: 0,
    });
  }

  let totalSent = 0;
  let totalSkipped = 0;
  let totalPushSent = 0;
  let totalPushRemoved = 0;
  const details: Array<{
    goalId: string;
    goalName: string;
    skipReason: string | null;
    candidates: number;
    claimed: number;
  }> = [];

  for (const goal of matchedGoals) {
    const [{ data: membersData }, { data: entriesData }, { data: logsData }] =
      await Promise.all([
        admin
          .from("goal_members")
          .select("user_id, role")
          .eq("goal_id", goal.id),
        admin
          .from("ledger_entries")
          .select("user_id, amount, status, entry_type, type, transaction_date")
          .eq("goal_id", goal.id),
        admin
          .from("goal_reminder_logs")
          .select("user_id")
          .eq("goal_id", goal.id)
          .eq("period_month", periodMonth),
      ]);

    const members = (membersData ?? []) as Array<{
      user_id: string;
      role: GoalMemberRole;
    }>;
    const entries = ((entriesData ?? []) as Array<
      Pick<
        LedgerEntryRow,
        "user_id" | "amount" | "status" | "entry_type" | "type" | "transaction_date"
      >
    >).map((e) => ({ ...e, amount: Number(e.amount) }));
    const loggedIds = (logsData ?? []).map((row) => String(row.user_id));

    const selection = selectMembersToRemind({
      goalStatus: goal.status,
      targetAmount: Number(goal.target_amount),
      entries,
      members,
      periodMonth,
      alreadyLoggedUserIds: loggedIds,
    });

    totalSkipped +=
      selection.skippedAlreadyContributed + selection.skippedAlreadyLogged;

    if (selection.skipReason || selection.userIdsToRemind.length === 0) {
      details.push({
        goalId: goal.id,
        goalName: goal.name,
        skipReason: selection.skipReason ?? "no_recipients",
        candidates: 0,
        claimed: 0,
      });
      continue;
    }

    if (dryRun) {
      totalSent += selection.userIdsToRemind.length;
      details.push({
        goalId: goal.id,
        goalName: goal.name,
        skipReason: null,
        candidates: selection.userIdsToRemind.length,
        claimed: 0,
      });
      continue;
    }

    // Claim chống gửi trùng TRƯỚC khi chèn thông báo & bắn Web Push (tránh race condition khi 2 job chạy đồng thời).
    const logRows = selection.userIdsToRemind.map((userId) => ({
      goal_id: goal.id,
      user_id: userId,
      period_month: periodMonth,
      sent_at: new Date().toISOString(),
    }));

    const { data: claimedRows, error: claimError } = await admin
      .from("goal_reminder_logs")
      .upsert(logRows, {
        onConflict: "goal_id,user_id,period_month",
        ignoreDuplicates: true,
      })
      .select("user_id");

    if (claimError) {
      details.push({
        goalId: goal.id,
        goalName: goal.name,
        skipReason: `claim_error:${claimError.message}`,
        candidates: selection.userIdsToRemind.length,
        claimed: 0,
      });
      continue;
    }

    const claimedUserIds = (claimedRows ?? []).map((row) => String(row.user_id));
    if (claimedUserIds.length === 0) {
      details.push({
        goalId: goal.id,
        goalName: goal.name,
        skipReason: "already_claimed",
        candidates: selection.userIdsToRemind.length,
        claimed: 0,
      });
      continue;
    }

    const message = buildReminderMessage(goal.name, day);
    const link = `/goals/${goal.id}`;

    // Lưu vào bảng notifications (kích hoạt luôn Supabase Realtime)
    const notificationRows = claimedUserIds.map((userId) => ({
      user_id: userId,
      goal_id: goal.id,
      type: "REMINDER",
      title: message.title,
      body: message.body,
      link,
      is_read: false,
    }));

    try {
      await admin.from("notifications").insert(notificationRows);
    } catch {
      // Vẫn tiếp tục gửi Web Push cho batch này
    }

    // Bắn Web Push ra màn hình điện thoại (bọc try/catch an toàn)
    try {
      const pushRes = await sendPushToUsers(claimedUserIds, {
        title: message.title,
        body: message.body,
        url: link,
        tag: `reminder-${goal.id}-${periodMonth}`,
      });
      totalPushSent += pushRes.sent;
      totalPushRemoved += pushRes.removed;
    } catch {
      // Không làm sập toàn bộ job nếu 1 batch push lỗi
    }

    totalSent += claimedUserIds.length;
    details.push({
      goalId: goal.id,
      goalName: goal.name,
      skipReason: null,
      candidates: selection.userIdsToRemind.length,
      claimed: claimedUserIds.length,
    });
  }

  return NextResponse.json({
    ok: true,
    dryRun,
    periodMonth,
    day,
    matchedGoals: matchedGoals.length,
    sent: totalSent,
    skipped: totalSkipped,
    pushSent: totalPushSent,
    pushRemoved: totalPushRemoved,
    details,
  });
}
