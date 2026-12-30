import { NextResponse, connection } from "next/server";
import { logAdminAction, requireAdminApi } from "@/lib/adminAuth";
import { canToggleUserBan } from "@/lib/adminHelpers";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const { id: targetUserId } = await context.params;
  if (!canToggleUserBan(auth.user.id, targetUserId)) {
    return NextResponse.json(
      { error: "Không thể tự khóa tài khoản quản trị của chính mình." },
      { status: 400 }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    action?: unknown;
  } | null;

  if (body?.action !== "ban" && body?.action !== "unban") {
    return NextResponse.json(
      { error: "Hành động không hợp lệ (chỉ nhận ban hoặc unban)." },
      { status: 400 }
    );
  }

  const banDuration = body.action === "ban" ? "876000h" : "none";
  const { error } = await auth.adminClient.auth.admin.updateUserById(
    targetUserId,
    { ban_duration: banDuration }
  );

  if (error) {
    return NextResponse.json(
      { error: `Không cập nhật được trạng thái tài khoản: ${error.message}` },
      { status: 500 }
    );
  }

  await logAdminAction({
    adminId: auth.user.id,
    action: body.action === "ban" ? "BAN_USER" : "UNBAN_USER",
    targetType: "user",
    targetId: targetUserId,
    metadata: { ban_duration: banDuration },
  });

  return NextResponse.json({
    ok: true,
    isBanned: body.action === "ban",
  });
}
