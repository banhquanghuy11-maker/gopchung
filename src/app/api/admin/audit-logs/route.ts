import { NextResponse, connection } from "next/server";
import { requireAdminApi } from "@/lib/adminAuth";

export async function GET() {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { adminClient } = auth;
  const { data: logs, error } = await adminClient
    .from("admin_audit_logs")
    .select("id, admin_id, action, target_type, target_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: "Không tải được nhật ký thao tác." },
      { status: 500 }
    );
  }

  const rows = logs ?? [];
  const adminIds = Array.from(
    new Set(rows.map((r) => r.admin_id).filter(Boolean))
  );
  const nameMap = new Map<string, string>();
  if (adminIds.length > 0) {
    const { data: profiles } = await adminClient
      .from("profiles")
      .select("id, full_name")
      .in("id", adminIds);
    for (const p of profiles ?? []) {
      if (p.full_name?.trim()) {
        nameMap.set(p.id, p.full_name.trim());
      }
    }
  }

  return NextResponse.json({
    logs: rows.map((r) => ({
      id: r.id,
      adminId: r.admin_id,
      adminName: nameMap.get(r.admin_id) ?? String(r.admin_id).slice(0, 8),
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      metadata: r.metadata ?? {},
      createdAt: r.created_at,
    })),
  });
}
