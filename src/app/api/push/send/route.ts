import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  canSendPushEvent,
  filterPushRecipients,
  sanitizeInternalLink,
} from "@/lib/pushSecurity";
import { sendPushToUsers } from "@/lib/webPush";
import type { GoalMemberRole } from "@/types/database";

export async function POST(request: Request) {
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
      goalId?: unknown;
      recipientIds?: unknown;
      title?: unknown;
      body?: unknown;
      link?: unknown;
      eventType?: unknown;
    } | null;

    const goalId = typeof body?.goalId === "string" ? body.goalId.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim().slice(0, 140) : "";
    const messageBody =
      typeof body?.body === "string" ? body.body.trim().slice(0, 320) : "";
    const eventType =
      typeof body?.eventType === "string" ? body.eventType.trim() : "GOAL_UPDATE";
    const safeLink = sanitizeInternalLink(body?.link, "/dashboard");
    const rawRecipients = Array.isArray(body?.recipientIds)
      ? body.recipientIds.filter((id): id is string => typeof id === "string")
      : [];

    if (!goalId || !title) {
      return NextResponse.json(
        { error: "Thiếu thông tin gửi thông báo." },
        { status: 400 }
      );
    }

    // Kiểm tra quyền của người gọi bằng session client (tôn trọng RLS)
    const { data: callerMember } = await supabase
      .from("goal_members")
      .select("role")
      .eq("goal_id", goalId)
      .eq("user_id", user.id)
      .maybeSingle();

    const callerRole = callerMember?.role as GoalMemberRole | undefined;
    if (!callerRole) {
      return NextResponse.json(
        { error: "Bạn không thuộc quỹ này." },
        { status: 403 }
      );
    }

    if (!canSendPushEvent(callerRole, eventType)) {
      return NextResponse.json(
        { error: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới gửi loại thông báo này." },
        { status: 403 }
      );
    }

    const { data: members } = await supabase
      .from("goal_members")
      .select("user_id")
      .eq("goal_id", goalId);

    const validRecipients = filterPushRecipients({
      recipientIds: rawRecipients,
      validMemberIds: (members ?? []).map((m) => m.user_id),
      excludeIds: [user.id],
    });

    if (validRecipients.length === 0) {
      return NextResponse.json({ sent: 0, removed: 0 });
    }

    const result = await sendPushToUsers(validRecipients, {
      title,
      body: messageBody,
      url: safeLink,
      tag: `conest-${goalId}-${eventType.toLowerCase()}`,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Lỗi xử lý gửi thông báo đẩy." },
      { status: 500 }
    );
  }
}
