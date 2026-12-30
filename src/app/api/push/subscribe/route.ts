import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isValidHttpsEndpoint } from "@/lib/pushSecurity";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập để bật thông báo." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      endpoint?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
      userAgent?: unknown;
    } | null;

    if (!body || !isValidHttpsEndpoint(body.endpoint)) {
      return NextResponse.json(
        { error: "Địa chỉ đăng ký thông báo (endpoint) không hợp lệ." },
        { status: 400 }
      );
    }

    const p256dh =
      typeof body.keys?.p256dh === "string" ? body.keys.p256dh.trim() : "";
    const auth =
      typeof body.keys?.auth === "string" ? body.keys.auth.trim() : "";

    if (!p256dh || !auth || p256dh.length > 512 || auth.length > 512) {
      return NextResponse.json(
        { error: "Thiếu khóa mã hóa thông báo đẩy (p256dh/auth)." },
        { status: 400 }
      );
    }

    const userAgent =
      typeof body.userAgent === "string"
        ? body.userAgent.slice(0, 400)
        : request.headers.get("user-agent")?.slice(0, 400) ?? null;

    // Dùng admin client (nếu có) sau khi đã xác thực session để xử lý sạch trường hợp đổi tài khoản trên cùng thiết bị.
    const writer = getSupabaseAdmin() ?? supabase;
    const { error } = await writer.from("push_subscriptions").upsert(
      {
        user_id: user.id,
        endpoint: body.endpoint.trim(),
        p256dh,
        auth,
        user_agent: userAgent,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      return NextResponse.json(
        { error: "Không lưu được đăng ký thông báo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Lỗi xử lý yêu cầu đăng ký thông báo." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Chưa đăng nhập." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      endpoint?: unknown;
    } | null;

    if (!body || !isValidHttpsEndpoint(body.endpoint)) {
      return NextResponse.json(
        { error: "Endpoint không hợp lệ." },
        { status: 400 }
      );
    }

    const writer = getSupabaseAdmin() ?? supabase;
    const { error } = await writer
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", body.endpoint.trim())
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "Không hủy được đăng ký thông báo." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Lỗi xử lý yêu cầu hủy thông báo." },
      { status: 500 }
    );
  }
}
