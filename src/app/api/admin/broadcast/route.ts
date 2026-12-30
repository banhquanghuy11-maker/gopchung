import { NextResponse, connection } from "next/server";
import { logAdminAction, requireAdminApi } from "@/lib/adminAuth";
import { validateBroadcastPayload } from "@/lib/adminHelpers";
import { sendPushToUsers } from "@/lib/webPush";

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function POST(request: Request) {
  await connection();
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return auth.response;
  }

  const rawBody = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!rawBody) {
    return NextResponse.json(
      { error: "Dữ liệu gửi không hợp lệ." },
      { status: 400 }
    );
  }

  const parsed = validateBroadcastPayload(rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { title, body, link, audience, sendPush } = parsed.data;
  const { adminClient, user } = auth;

  const recipientSet = new Set<string>();

  if (audience === "push_only") {
    const { data: pushRows } = await adminClient
      .from("push_subscriptions")
      .select("user_id");
    for (const row of pushRows ?? []) {
      if (row.user_id) {
        recipientSet.add(String(row.user_id));
      }
    }
  } else {
    for (let page = 1; page <= 10; page++) {
      const { data, error } = await adminClient.auth.admin.listUsers({
        page,
        perPage: 1000,
      });
      if (error || !data?.users) {
        break;
      }
      for (const u of data.users) {
        recipientSet.add(u.id);
      }
      if (data.users.length < 1000) {
        break;
      }
    }
  }

  const recipientIds = Array.from(recipientSet);
  if (recipientIds.length === 0) {
    return NextResponse.json({
      ok: true,
      recipients: 0,
      notificationsCreated: 0,
      pushSent: 0,
      pushRemoved: 0,
    });
  }

  // Ghi bảng notifications theo batch nhỏ (200 dòng/batch)
  let notificationsCreated = 0;
  for (const batch of chunkArray(recipientIds, 200)) {
    const rows = batch.map((uid) => ({
      user_id: uid,
      goal_id: null,
      type: "SYSTEM",
      title,
      body,
      link,
      is_read: false,
    }));
    const { error } = await adminClient.from("notifications").insert(rows);
    if (!error) {
      notificationsCreated += batch.length;
    }
  }

  let pushSent = 0;
  let pushRemoved = 0;
  if (sendPush) {
    for (const batch of chunkArray(recipientIds, 100)) {
      try {
        const res = await sendPushToUsers(batch, {
          title,
          body,
          url: link,
          tag: "conest-system-broadcast",
        });
        pushSent += res.sent;
        pushRemoved += res.removed;
      } catch {
        // Tiếp tục các batch sau dù 1 batch lỗi
      }
    }
  }

  await logAdminAction({
    adminId: user.id,
    action: "BROADCAST_SYSTEM_NOTIFICATION",
    targetType: "notification",
    metadata: {
      title,
      audience,
      sendPush,
      recipients: recipientIds.length,
      notificationsCreated,
      pushSent,
    },
  });

  return NextResponse.json({
    ok: true,
    recipients: recipientIds.length,
    notificationsCreated,
    pushSent,
    pushRemoved,
  });
}
