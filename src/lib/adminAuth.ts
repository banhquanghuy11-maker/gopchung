import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Xác thực Super Admin phía server:
 * 1. Kiểm tra JWT phiên hiện tại qua @supabase/ssr getUser().
 * 2. Truy vấn bảng khóa kín RLS `app_admins` bằng `supabaseAdmin`.
 * Tuyệt đối không hardcode email client hay tin raw_user_meta_data.
 */
export async function getCurrentAdminUser(): Promise<{ user: User } | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return null;
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return null;
    }

    const { data, error } = await admin
      .from("app_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return { user };
  } catch {
    return null;
  }
}

export async function requireAdminApi(): Promise<
  | { ok: true; user: User; adminClient: NonNullable<ReturnType<typeof getSupabaseAdmin>> }
  | { ok: false; response: NextResponse }
> {
  const adminClient = getSupabaseAdmin();
  if (!adminClient) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Chưa cấu hình SUPABASE_SECRET_KEY trên máy chủ." },
        { status: 500 }
      ),
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const { data: adminRow, error } = await adminClient
    .from("app_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !adminRow) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return { ok: true, user, adminClient };
}

export async function logAdminAction(params: {
  adminId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) {
    return;
  }
  try {
    await admin.from("admin_audit_logs").insert({
      admin_id: params.adminId,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Log audit lỗi không làm gián đoạn phản hồi chính
  }
}
