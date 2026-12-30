import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { sendPushToUsers } from "@/lib/webPush";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Vui lòng đăng nhập trước." },
        { status: 401 }
      );
    }

    const result = await sendPushToUsers([user.id], {
      title: "CoNest — Thông báo thử",
      body: "Thiết bị này đã sẵn sàng nhận thông báo khi cả nhà góp quỹ.",
      url: "/profile",
      tag: "conest-test-notification",
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Không gửi được thông báo thử." },
      { status: 500 }
    );
  }
}
