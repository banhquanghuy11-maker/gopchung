import { NextResponse, connection } from "next/server";
import { requireAdminApi } from "@/lib/adminAuth";
import { classifyUserAgentOS } from "@/lib/adminHelpers";
import {
  computeGoalFinancials,
  computeProgressPercent,
} from "@/lib/finance/goalHelpers";
import type { LedgerEntryRow } from "@/types/database";

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient } = auth;

  // TUYỆT ĐỐI KHÔNG truy vấn personal_budgets, daily_expenses, receipt_url hay bank_account_*
  const [
    goalsRes,
    { data: memberRows },
    { data: ledgerRows },
    { data: logRows },
    { data: pushRows },
  ] = await Promise.all([
    adminClient
      .from("goals")
      .select("id, name, category, target_amount, reminder_day, status, start_date")
      .order("start_date", { ascending: false }),
    adminClient.from("goal_members").select("goal_id, user_id"),
    adminClient
      .from("ledger_entries")
      .select("goal_id, amount, status, entry_type, type"),
    adminClient
      .from("goal_reminder_logs")
      .select("id, goal_id, user_id, period_month, sent_at")
      .order("sent_at", { ascending: false })
      .limit(30),
    adminClient.from("push_subscriptions").select("user_id, user_agent"),
  ]);

  const rawGoals = goalsRes.data ?? [];
  const memberCountByGoal = new Map<string, number>();
  for (const m of memberRows ?? []) {
    memberCountByGoal.set(
      m.goal_id,
      (memberCountByGoal.get(m.goal_id) ?? 0) + 1
    );
  }

  const entriesByGoal = new Map<
    string,
    Array<Pick<LedgerEntryRow, "amount" | "status" | "entry_type" | "type">>
  >();
  for (const e of ledgerRows ?? []) {
    const list = entriesByGoal.get(e.goal_id) ?? [];
    list.push({
      amount: Number(e.amount),
      status: e.status,
      entry_type: e.entry_type,
      type: e.type,
    });
    entriesByGoal.set(e.goal_id, list);
  }

  const goalNameMap = new Map<string, string>();
  const goals = rawGoals.map((g) => {
    goalNameMap.set(g.id, g.name);
    const { currentBalance } = computeGoalFinancials(
      entriesByGoal.get(g.id) ?? []
    );
    return {
      id: g.id,
      name: g.name,
      category: g.category,
      status: g.status,
      memberCount: memberCountByGoal.get(g.id) ?? 0,
      reminderDay: g.reminder_day ?? 5,
      progressPercent: computeProgressPercent(
        currentBalance,
        Number(g.target_amount)
      ),
      createdAt: g.start_date,
    };
  });

  // Lấy tên người dùng cho 30 dòng nhật ký nhắc quỹ
  const logUserIds = Array.from(
    new Set((logRows ?? []).map((r) => r.user_id).filter(Boolean))
  );
  const profileNameMap = new Map<string, string>();
  if (logUserIds.length > 0) {
    const { data: profiles } = await adminClient
      .from("profiles")
      .select("id, full_name")
      .in("id", logUserIds);
    for (const p of profiles ?? []) {
      if (p.full_name?.trim()) {
        profileNameMap.set(p.id, p.full_name.trim());
      }
    }
  }

  const reminderLogs = (logRows ?? []).map((r) => ({
    id: r.id,
    goalId: r.goal_id,
    goalName: goalNameMap.get(r.goal_id) ?? "Quỹ gia đình",
    userId: r.user_id,
    userName: profileNameMap.get(r.user_id) ?? String(r.user_id).slice(0, 8),
    periodMonth: r.period_month,
    sentAt: r.sent_at,
  }));

  const osCounts = new Map<string, number>();
  const uniquePushUsers = new Set<string>();
  for (const pr of pushRows ?? []) {
    uniquePushUsers.add(pr.user_id);
    const os = classifyUserAgentOS(pr.user_agent);
    osCounts.set(os, (osCounts.get(os) ?? 0) + 1);
  }

  const byOS = Array.from(osCounts.entries())
    .map(([os, count]) => ({ os, count }))
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    goals,
    reminderLogs,
    pushStats: {
      totalDevices: (pushRows ?? []).length,
      uniqueUsers: uniquePushUsers.size,
      byOS,
    },
  });
}
