import { NextResponse, connection } from "next/server";
import { requireAdminApi } from "@/lib/adminAuth";
import { FEEDBACK_STATUSES } from "@/lib/adminHelpers";

export async function GET(request: Request) {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient } = auth;
  const { searchParams } = new URL(request.url);
  const statusFilter = (searchParams.get("status") ?? "ALL").toUpperCase();

  let query = adminClient
    .from("feedback_reports")
    .select(
      "id, user_id, category, message, page_url, status, admin_note, created_at, updated_at"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (
    statusFilter !== "ALL" &&
    (FEEDBACK_STATUSES as readonly string[]).includes(statusFilter)
  ) {
    query = query.eq("status", statusFilter);
  }

  const { data: rows, error } = await query;
  if (error) {
    return NextResponse.json(
      { error: "Không tải được danh sách góp ý." },
      { status: 500 }
    );
  }

  const feedbackRows = rows ?? [];
  const userIds = Array.from(
    new Set(feedbackRows.map((r) => r.user_id).filter(Boolean))
  );

  const profileNameMap = new Map<string, string>();
  const emailMap = new Map<string, string>();

  if (userIds.length > 0) {
    const [{ data: profiles }, { data: authList }] = await Promise.all([
      adminClient
        .from("profiles")
        .select("id, full_name")
        .in("id", userIds),
      adminClient.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);

    for (const p of profiles ?? []) {
      if (p.full_name?.trim()) {
        profileNameMap.set(p.id, p.full_name.trim());
      }
    }
    for (const u of authList?.users ?? []) {
      if (u.email) {
        emailMap.set(u.id, u.email);
      }
    }
  }

  const items = feedbackRows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userName:
      profileNameMap.get(r.user_id) ??
      emailMap.get(r.user_id) ??
      String(r.user_id).slice(0, 8),
    userEmail: emailMap.get(r.user_id) ?? "",
    category: r.category,
    message: r.message,
    pageUrl: r.page_url,
    status: r.status,
    adminNote: r.admin_note ?? "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  return NextResponse.json({ items });
}
