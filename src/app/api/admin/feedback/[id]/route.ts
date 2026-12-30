import { NextResponse, connection } from "next/server";
import { logAdminAction, requireAdminApi } from "@/lib/adminAuth";
import { FEEDBACK_STATUSES } from "@/lib/adminHelpers";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    status?: unknown;
    adminNote?: unknown;
  } | null;

  const status =
    typeof body?.status === "string" ? body.status.toUpperCase() : "";
  if (!(FEEDBACK_STATUSES as readonly string[]).includes(status)) {
    return NextResponse.json(
      { error: "Trạng thái góp ý không hợp lệ." },
      { status: 400 }
    );
  }

  const adminNote =
    typeof body?.adminNote === "string"
      ? body.adminNote.trim().slice(0, 1000)
      : "";

  const { error } = await auth.adminClient
    .from("feedback_reports")
    .update({
      status,
      admin_note: adminNote || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: "Không cập nhật được góp ý." },
      { status: 500 }
    );
  }

  await logAdminAction({
    adminId: auth.user.id,
    action: "UPDATE_FEEDBACK",
    targetType: "feedback_report",
    targetId: id,
    metadata: { status, hasNote: Boolean(adminNote) },
  });

  return NextResponse.json({ ok: true, status, adminNote });
}
