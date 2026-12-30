import { NextResponse, connection } from "next/server";
import { requireAdminApi } from "@/lib/adminAuth";
import { computeMonthlySignupsChart } from "@/lib/adminHelpers";

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient } = auth;
  const now = new Date();
  const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;

  // Thu thập toàn bộ auth users theo phân trang để thống kê chính xác
  const allUsers: Array<{ id: string; created_at: string }> = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await adminClient.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error || !data?.users) {
      break;
    }
    for (const u of data.users) {
      allUsers.push({ id: u.id, created_at: u.created_at });
    }
    if (data.users.length < 1000) {
      break;
    }
  }

  const newUsers7d = allUsers.filter(
    (u) => new Date(u.created_at).getTime() >= sevenDaysAgo
  ).length;
  const newUsers30d = allUsers.filter(
    (u) => new Date(u.created_at).getTime() >= thirtyDaysAgo
  ).length;

  const [
    { count: totalGoals },
    { count: verifiedEntriesCount },
    { count: pushDevicesCount },
    { count: newFeedbackCount },
  ] = await Promise.all([
    adminClient.from("goals").select("id", { count: "exact", head: true }),
    adminClient
      .from("ledger_entries")
      .select("id", { count: "exact", head: true })
      .eq("status", "VERIFIED"),
    adminClient
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true }),
    adminClient
      .from("feedback_reports")
      .select("id", { count: "exact", head: true })
      .eq("status", "NEW"),
  ]);

  const monthlySignups = computeMonthlySignupsChart(
    allUsers.map((u) => u.created_at),
    now
  );

  return NextResponse.json({
    totalUsers: allUsers.length,
    newUsers7d,
    newUsers30d,
    totalGoals: totalGoals ?? 0,
    verifiedEntriesCount: verifiedEntriesCount ?? 0,
    pushDevicesCount: pushDevicesCount ?? 0,
    newFeedbackCount: newFeedbackCount ?? 0,
    monthlySignups,
  });
}
