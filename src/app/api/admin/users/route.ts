import { NextResponse, connection } from "next/server";
import { requireAdminApi } from "@/lib/adminAuth";

export async function GET(request: Request) {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient } = auth;
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const perPage = Math.min(
    100,
    Math.max(5, Number.parseInt(searchParams.get("perPage") ?? "20", 10) || 20)
  );
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  // Nếu có từ khóa tìm kiếm, lấy đợt lớn hơn để lọc theo email/tên chính xác phía server
  const fetchPage = q ? 1 : page;
  const fetchPerPage = q ? 500 : perPage;

  const { data: listData, error: listError } =
    await adminClient.auth.admin.listUsers({
      page: fetchPage,
      perPage: fetchPerPage,
    });

  if (listError || !listData) {
    return NextResponse.json(
      { error: "Không tải được danh sách người dùng." },
      { status: 500 }
    );
  }

  const authUsers = listData.users ?? [];
  const userIds = authUsers.map((u) => u.id);

  const profileMap = new Map<
    string,
    { full_name: string | null; avatar_url: string | null }
  >();
  const goalCountMap = new Map<string, number>();
  const pushUserSet = new Set<string>();

  if (userIds.length > 0) {
    const [{ data: profiles }, { data: memberships }, { data: pushRows }] =
      await Promise.all([
        adminClient
          .from("profiles")
          .select("id, full_name, avatar_url")
          .in("id", userIds),
        adminClient
          .from("goal_members")
          .select("user_id")
          .in("user_id", userIds),
        adminClient
          .from("push_subscriptions")
          .select("user_id")
          .in("user_id", userIds),
      ]);

    for (const p of profiles ?? []) {
      profileMap.set(p.id, {
        full_name: p.full_name,
        avatar_url: p.avatar_url,
      });
    }
    for (const m of memberships ?? []) {
      goalCountMap.set(m.user_id, (goalCountMap.get(m.user_id) ?? 0) + 1);
    }
    for (const pr of pushRows ?? []) {
      pushUserSet.add(pr.user_id);
    }
  }

  const nowMs = Date.now();
  let items = authUsers.map((u) => {
    const profile = profileMap.get(u.id);
    const fullName =
      profile?.full_name?.trim() ||
      (typeof u.user_metadata?.full_name === "string"
        ? u.user_metadata.full_name.trim()
        : "") ||
      "Chưa đặt tên";
    const bannedUntil = (u as { banned_until?: string | null }).banned_until;
    const isBanned = Boolean(
      bannedUntil && new Date(bannedUntil).getTime() > nowMs
    );

    return {
      id: u.id,
      email: u.email ?? "",
      fullName,
      avatarUrl: profile?.avatar_url ?? null,
      createdAt: u.created_at,
      lastSignInAt: u.last_sign_in_at ?? null,
      goalsCount: goalCountMap.get(u.id) ?? 0,
      hasPush: pushUserSet.has(u.id),
      isBanned,
    };
  });

  let total = (listData as { total?: number }).total ?? items.length;

  if (q) {
    items = items.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.fullName.toLowerCase().includes(q)
    );
    total = items.length;
    const start = (page - 1) * perPage;
    items = items.slice(start, start + perPage);
  }

  return NextResponse.json({
    users: items,
    total,
    page,
    perPage,
  });
}
