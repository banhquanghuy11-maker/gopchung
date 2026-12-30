"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import {
  createAdjustmentSchema,
  createGoalSchema,
  createLedgerEntrySchema,
  deleteGoalSchema,
  deleteMilestoneSchema,
  isValidReceiptPath,
  joinGoalSchema,
  recordSpecialEntrySchema,
  reviewLedgerEntrySchema,
  saveMilestoneSchema,
  savePhaseSchema,
  simpleMonthlyTargetSchema,
  updateGoalBankSchema,
  updateGoalSettingsSchema,
  updateGoalStatusSchema,
  updateMemberRoleSchema,
  updateReminderDaySchema,
} from "@/lib/phase2/schemas";
import { findBankByBin, normalizeAccountNo, toTransferAscii } from "@/lib/banks";
import { buildDefaultMilestones } from "@/lib/calendarReminder";
import { getDreamByCategory, resolveGoalCover } from "@/lib/dreams";
import { toISODateLocal } from "@/lib/finance/goalHelpers";
import { formatVND } from "@/lib/format";
import { sanitizeInternalLink } from "@/lib/pushSecurity";
import { sendPushToUsers } from "@/lib/webPush";
import {
  extractFieldErrors,
  mapDatabaseError,
  type ActionResult,
} from "@/lib/phase2/errors";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInviteCode(length = 8): string {
  const bytes = crypto.randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

async function requireAuthenticatedUser() {
  if (!isSupabaseConfigured()) {
    return {
      error: "Chưa cấu hình kết nối Supabase (.env.local).",
      supabase: null,
      user: null,
    };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      supabase: null,
      user: null,
    };
  }

  return { error: null, supabase, user };
}

async function sendGoalNotificationBestEffort(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    goalId: string;
    recipientIds: string[];
    type: string;
    title: string;
    body: string;
    link: string;
  }
): Promise<void> {
  const uniqueIds = Array.from(new Set(params.recipientIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return;
  }
  const safeLink = sanitizeInternalLink(params.link, `/goals/${params.goalId}`);

  // Chạy song song: (1) lưu bảng notifications + bắn Supabase Realtime, (2) gửi Web Push ra màn hình điện thoại.
  await Promise.allSettled([
    (async () => {
      try {
        await supabase.rpc("send_goal_notification", {
          p_goal_id: params.goalId,
          p_recipient_ids: uniqueIds,
          p_type: params.type,
          p_title: params.title,
          p_body: params.body,
          p_link: safeLink,
        });
      } catch {
        // Không làm gián đoạn luồng chính nếu RPC thông báo lỗi
      }
    })(),
    (async () => {
      try {
        await sendPushToUsers(uniqueIds, {
          title: params.title,
          body: params.body,
          url: safeLink,
          tag: `conest-${params.goalId}-${params.type.toLowerCase()}`,
        });
      } catch {
        // Không làm gián đoạn luồng chính nếu Web Push lỗi
      }
    })(),
  ]);
}

async function getDisplayNameForUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  fallback?: string
): Promise<string> {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    if (typeof data?.full_name === "string" && data.full_name.trim()) {
      return data.full_name.trim();
    }
  } catch {
    // Dùng fallback
  }
  return fallback || "Một thành viên";
}

export async function createGoalAction(payload: {
  name: string;
  description?: string;
  targetAmount: number;
  inflationRate?: number;
  expectedYieldRate?: number;
  startDate?: string;
  bankBin?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankAccountName?: string;
  category?: "house" | "apartment" | "car" | "dream";
  coverImage?: string;
}): Promise<ActionResult<{ goalId: string }>> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = createGoalSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin quỹ.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const inviteCode = generateInviteCode(8);
  const startDate = parsed.data.startDate ?? toISODateLocal(new Date());
  const dream = getDreamByCategory(parsed.data.category);
  const resolvedCover = resolveGoalCover(parsed.data.coverImage, dream.id);

  const hasBank = Boolean(
    parsed.data.bankBin &&
      parsed.data.bankAccountNo &&
      parsed.data.bankAccountName
  );
  const bankInfo = hasBank ? findBankByBin(parsed.data.bankBin) : null;

  const { data: createdGoal, error: goalError } = await supabase
    .from("goals")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      target_amount: parsed.data.targetAmount,
      inflation_rate: 0,
      expected_yield_rate: 0,
      start_date: startDate,
      invite_code: inviteCode,
      status: "ACTIVE",
      created_by: user.id,
      category: dream.id,
      cover_image: resolvedCover,
      bank_bin: hasBank ? parsed.data.bankBin!.trim() : null,
      bank_name: hasBank
        ? bankInfo?.name ?? parsed.data.bankName?.trim() ?? null
        : null,
      bank_account_no: hasBank
        ? normalizeAccountNo(parsed.data.bankAccountNo!)
        : null,
      bank_account_name: hasBank
        ? toTransferAscii(parsed.data.bankAccountName!, 60)
        : null,
    })
    .select("id")
    .single();

  if (goalError || !createdGoal) {
    return {
      status: "error",
      message: mapDatabaseError(goalError, "Không thể tạo quỹ mới."),
    };
  }

  // Đảm bảo user có vai trò OWNER trong goal_members (an toàn kể cả khi DB đã có trigger).
  const { data: existingMember } = await supabase
    .from("goal_members")
    .select("goal_id")
    .eq("goal_id", createdGoal.id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existingMember) {
    const { error: memberError } = await supabase.from("goal_members").insert({
      goal_id: createdGoal.id,
      user_id: user.id,
      role: "OWNER",
    });

    if (memberError && memberError.code !== "23505") {
      return {
        status: "error",
        message: mapDatabaseError(
          memberError,
          "Đã tạo quỹ nhưng chưa thêm được bạn làm chủ quỹ."
        ),
      };
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Tạo quỹ mới thành công!",
    data: { goalId: String(createdGoal.id) },
  };
}

export async function updateGoalSettingsAction(payload: {
  goalId: string;
  name: string;
  description?: string;
  targetAmount: number;
  category: "house" | "apartment" | "car" | "dream";
  coverImage: string;
  bankBin?: string;
  bankName?: string;
  bankAccountNo?: string;
  bankAccountName?: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = updateGoalSettingsSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin quỹ.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { goalId } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có quyền chỉnh sửa quỹ.",
    };
  }

  const hasBank = Boolean(
    parsed.data.bankBin &&
      parsed.data.bankAccountNo &&
      parsed.data.bankAccountName
  );
  const bankInfo = hasBank ? findBankByBin(parsed.data.bankBin) : null;

  const { error } = await supabase
    .from("goals")
    .update({
      name: parsed.data.name,
      description: parsed.data.description?.trim() || null,
      target_amount: parsed.data.targetAmount,
      category: parsed.data.category,
      cover_image: resolveGoalCover(parsed.data.coverImage, parsed.data.category),
      bank_bin: hasBank ? parsed.data.bankBin!.trim() : null,
      bank_name: hasBank
        ? bankInfo?.name ?? parsed.data.bankName?.trim() ?? null
        : null,
      bank_account_no: hasBank
        ? normalizeAccountNo(parsed.data.bankAccountNo!)
        : null,
      bank_account_name: hasBank
        ? toTransferAscii(parsed.data.bankAccountName!, 60)
        : null,
    })
    .eq("id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể cập nhật thông tin quỹ."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã lưu cài đặt quỹ!",
  };
}

export async function updateGoalStatusAction(payload: {
  goalId: string;
  status: "ACTIVE" | "ARCHIVED";
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = updateGoalStatusSchema.safeParse(payload);
  if (!parsed.success) {
    return { status: "error", message: "Yêu cầu không hợp lệ." };
  }

  const { supabase, user } = auth;
  const { goalId, status } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có thể lưu trữ/mở lại quỹ.",
    };
  }

  const { error } = await supabase
    .from("goals")
    .update({ status })
    .eq("id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể đổi trạng thái quỹ."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message:
      status === "ARCHIVED"
        ? "Đã chuyển quỹ vào mục Đã lưu trữ."
        : "Đã mở lại quỹ đang thực hiện!",
  };
}

export async function deleteGoalAction(payload: {
  goalId: string;
  confirmName: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = deleteGoalSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Thông tin xác nhận chưa hợp lệ.",
    };
  }

  const { supabase, user } = auth;
  const { goalId, confirmName } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || membership.role !== "OWNER") {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ mới có quyền xóa vĩnh viễn quỹ.",
    };
  }

  const { data: goal } = await supabase
    .from("goals")
    .select("name")
    .eq("id", goalId)
    .maybeSingle();

  if (!goal) {
    return { status: "error", message: "Không tìm thấy quỹ." };
  }

  if (goal.name.trim() !== confirmName.trim()) {
    return {
      status: "error",
      message: "Tên quỹ nhập lại chưa khớp chính xác.",
    };
  }

  const { error } = await supabase.from("goals").delete().eq("id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể xóa quỹ."),
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã xóa vĩnh viễn quỹ.",
  };
}

export async function leaveGoalAction(payload: {
  goalId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { supabase, user } = auth;
  const { goalId } = payload;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { status: "error", message: "Bạn không thuộc quỹ này." };
  }

  if (membership.role === "OWNER") {
    return {
      status: "error",
      message: "Trưởng quỹ không thể rời quỹ. Hãy xóa quỹ nếu không dùng nữa.",
    };
  }

  const { error } = await supabase
    .from("goal_members")
    .delete()
    .eq("goal_id", goalId)
    .eq("user_id", user.id);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể rời khỏi quỹ."),
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Bạn đã rời khỏi quỹ.",
  };
}

export async function removeMemberAction(payload: {
  goalId: string;
  targetUserId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { supabase, user } = auth;
  const { goalId, targetUserId } = payload;

  if (targetUserId === user.id) {
    return { status: "error", message: "Không thể tự gỡ chính mình." };
  }

  const { data: caller } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!caller || caller.role !== "OWNER") {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ mới có quyền gỡ thành viên.",
    };
  }

  const { error } = await supabase
    .from("goal_members")
    .delete()
    .eq("goal_id", goalId)
    .eq("user_id", targetUserId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể gỡ thành viên."),
    };
  }

  revalidatePath(`/goals/${goalId}`);

  return {
    status: "success",
    message: "Đã gỡ thành viên khỏi quỹ.",
  };
}

export async function updateGoalBankAction(payload: {
  goalId: string;
  bankBin: string;
  bankName: string;
  bankAccountNo: string;
  bankAccountName: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = updateGoalBankSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin tài khoản ngân hàng.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { goalId, bankBin, bankName, bankAccountNo, bankAccountName } =
    parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có thể cập nhật tài khoản nhận quỹ.",
    };
  }

  const bankInfo = findBankByBin(bankBin);
  const { error } = await supabase
    .from("goals")
    .update({
      bank_bin: bankBin.trim(),
      bank_name: bankInfo?.name ?? bankName.trim(),
      bank_account_no: normalizeAccountNo(bankAccountNo),
      bank_account_name: toTransferAscii(bankAccountName, 60),
    })
    .eq("id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể cập nhật tài khoản nhận quỹ."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Đã cập nhật tài khoản nhận quỹ!",
  };
}

export async function joinGoalByCodeAction(payload: {
  code: string;
}): Promise<ActionResult<{ goalId: string }>> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = joinGoalSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng nhập mã mời hợp lệ.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { data, error } = await auth.supabase.rpc("join_goal_by_code", {
    p_code: parsed.data.code.trim(),
  });

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(
        error,
        "Mã mời không đúng hoặc không thể tham gia quỹ."
      ),
    };
  }

  const goalId =
    typeof data === "string"
      ? data
      : data && typeof data === "object" && "goal_id" in data
        ? String((data as { goal_id: unknown }).goal_id)
        : null;

  if (!goalId) {
    return {
      status: "error",
      message: "Mã mời không tồn tại hoặc không còn hiệu lực.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã tham gia quỹ thành công!",
    data: { goalId },
  };
}

export async function createLedgerEntryAction(payload: {
  goalId: string;
  amount: number;
  type: "DEPOSIT" | "INTEREST" | "WITHDRAWAL";
  transactionDate: string;
  note?: string;
  receiptPath?: string | null;
  idempotencyKey: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = createLedgerEntrySchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin giao dịch.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { goalId, amount, type, transactionDate, note, receiptPath, idempotencyKey } =
    parsed.data;

  // Kiểm tra quyền thành viên
  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return {
      status: "error",
      message: "Bạn không thuộc quỹ này.",
    };
  }

  if (membership.role === "VIEWER") {
    return {
      status: "error",
      message: "Tài khoản Chỉ xem không thể ghi nhận giao dịch mới.",
    };
  }

  // Xác thực đường dẫn ảnh biên lai nếu có
  const normalizedReceiptPath = receiptPath?.trim() || null;
  if (
    normalizedReceiptPath &&
    !isValidReceiptPath(normalizedReceiptPath, goalId, user.id)
  ) {
    return {
      status: "error",
      message: "Đường dẫn ảnh biên lai không hợp lệ.",
    };
  }

  // WITHDRAWAL lưu số âm để tổng amount VERIFIED phản ánh đúng số dư thực tế
  const signedAmount =
    type === "WITHDRAWAL" ? -Math.abs(amount) : Math.abs(amount);
  const entryType =
    type === "INTEREST"
      ? "INTEREST"
      : type === "WITHDRAWAL"
        ? "EXPENSE"
        : "CONTRIBUTION";

  const { error } = await supabase.from("ledger_entries").insert({
    goal_id: goalId,
    user_id: user.id,
    amount: signedAmount,
    type,
    entry_type: entryType,
    status: "PENDING",
    receipt_url: normalizedReceiptPath,
    note: note?.trim() || null,
    transaction_date: transactionDate,
    idempotency_key: idempotencyKey,
  });

  if (error) {
    // Nếu lỗi không phải trùng idempotency, cố gắng dọn file vừa upload (best-effort)
    if (normalizedReceiptPath && error.code !== "23505") {
      await supabase.storage.from("receipts").remove([normalizedReceiptPath]);
    }
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể ghi nhận giao dịch."),
    };
  }

  // Báo cho các Trưởng quỹ / Thủ quỹ (trừ chính người gửi)
  const [{ data: reviewers }, { data: goalInfo }, senderName] =
    await Promise.all([
      supabase
        .from("goal_members")
        .select("user_id")
        .eq("goal_id", goalId)
        .in("role", ["OWNER", "TREASURER"]),
      supabase.from("goals").select("name").eq("id", goalId).maybeSingle(),
      getDisplayNameForUser(
        supabase,
        user.id,
        typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim()
          : user.email ?? undefined
      ),
    ]);

  const recipientIds = (reviewers ?? [])
    .map((r) => r.user_id)
    .filter((id) => id !== user.id);

  await sendGoalNotificationBestEffort(supabase, {
    goalId,
    recipientIds,
    type: "PENDING_ENTRY",
    title: `${senderName} vừa gửi khoản đóng góp`,
    body: `${formatVND(Math.abs(amount))} vào quỹ "${goalInfo?.name ?? "gia đình"}" — chờ xác nhận.`,
    link: `/goals/${goalId}`,
  });

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Đã gửi! Chờ Trưởng quỹ xác nhận đã nhận tiền.",
  };
}

export async function createSpecialEntryAction(payload: {
  goalId: string;
  entryType: "INTEREST" | "EXPENSE";
  amount: number;
  transactionDate: string;
  note?: string;
  receiptPath?: string | null;
  idempotencyKey: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = recordSpecialEntrySchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin giao dịch.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const {
    goalId,
    entryType,
    amount,
    transactionDate,
    note,
    receiptPath,
    idempotencyKey,
  } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message:
        "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có quyền ghi lãi tiết kiệm hoặc giải ngân.",
    };
  }

  const normalizedReceiptPath =
    entryType === "EXPENSE" ? receiptPath?.trim() || null : null;
  if (
    normalizedReceiptPath &&
    !isValidReceiptPath(normalizedReceiptPath, goalId, user.id)
  ) {
    return {
      status: "error",
      message: "Đường dẫn ảnh hóa đơn không hợp lệ.",
    };
  }

  const legacyType = entryType === "INTEREST" ? "INTEREST" : "WITHDRAWAL";
  const { error } = await supabase.from("ledger_entries").insert({
    goal_id: goalId,
    user_id: user.id,
    amount: Math.abs(amount),
    type: legacyType,
    entry_type: entryType,
    status: "VERIFIED",
    receipt_url: normalizedReceiptPath,
    note: note?.trim() || null,
    transaction_date: transactionDate,
    idempotency_key: idempotencyKey,
    verified_by: user.id,
    verified_at: new Date().toISOString(),
  });

  if (error) {
    if (normalizedReceiptPath && error.code !== "23505") {
      await supabase.storage.from("receipts").remove([normalizedReceiptPath]);
    }
    return {
      status: "error",
      message: mapDatabaseError(
        error,
        entryType === "INTEREST"
          ? "Không thể ghi nhận tiền lãi tiết kiệm."
          : "Không thể ghi nhận khoản giải ngân."
      ),
    };
  }

  // Báo cho tất cả thành viên còn lại trong quỹ khi ghi nhận Lãi tiết kiệm hoặc Giải ngân
  const [{ data: allMembers }, { data: goalInfo }, actorName] =
    await Promise.all([
      supabase.from("goal_members").select("user_id").eq("goal_id", goalId),
      supabase.from("goals").select("name").eq("id", goalId).maybeSingle(),
      getDisplayNameForUser(supabase, user.id, "Thủ quỹ"),
    ]);

  const otherMemberIds = (allMembers ?? [])
    .map((m) => m.user_id)
    .filter((id) => id !== user.id);

  const amountText = formatVND(Math.abs(amount));
  const goalName = goalInfo?.name ?? "gia đình";

  await sendGoalNotificationBestEffort(supabase, {
    goalId,
    recipientIds: otherMemberIds,
    type: "GOAL_UPDATE",
    title:
      entryType === "INTEREST"
        ? `Quỹ ${goalName} vừa có tiền lãi`
        : `Quỹ ${goalName} vừa giải ngân`,
    body:
      entryType === "INTEREST"
        ? `${actorName} đã ghi nhận +${amountText} lãi tiết kiệm${note?.trim() ? ` (${note.trim()})` : ""}.`
        : `${actorName} đã ghi nhận -${amountText} giải ngân${note?.trim() ? ` (${note.trim()})` : ""}.`,
    link: `/goals/${goalId}`,
  });

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");

  return {
    status: "success",
    message:
      entryType === "INTEREST"
        ? "Đã ghi nhận lãi tiết kiệm vào quỹ!"
        : "Đã ghi nhận khoản giải ngân / chi quỹ!",
  };
}

export async function reviewLedgerEntryAction(payload: {
  goalId: string;
  entryId: string;
  decision: "VERIFIED" | "REJECTED";
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = reviewLedgerEntrySchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Yêu cầu duyệt giao dịch không hợp lệ.",
    };
  }

  const { supabase, user } = auth;
  const { goalId, entryId, decision } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || (membership.role !== "OWNER" && membership.role !== "TREASURER")) {
    return {
      status: "error",
      message: "Chỉ Chủ quỹ hoặc Thủ quỹ mới có quyền duyệt giao dịch.",
    };
  }

  const { data: updated, error } = await supabase
    .from("ledger_entries")
    .update({
      status: decision,
      verified_by: user.id,
      verified_at: new Date().toISOString(),
    })
    .eq("id", entryId)
    .eq("goal_id", goalId)
    .eq("status", "PENDING")
    .select("id, user_id, amount")
    .maybeSingle();

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể cập nhật trạng thái giao dịch."),
    };
  }

  if (!updated) {
    return {
      status: "error",
      message: "Giao dịch này không còn ở trạng thái Chờ duyệt.",
    };
  }

  const [{ data: goalInfo }, reviewerName, contributorName, { data: allMembers }] =
    await Promise.all([
      supabase.from("goals").select("name").eq("id", goalId).maybeSingle(),
      getDisplayNameForUser(supabase, user.id, "Trưởng quỹ"),
      updated.user_id
        ? getDisplayNameForUser(supabase, updated.user_id, "Thành viên")
        : Promise.resolve("Thành viên"),
      decision === "VERIFIED"
        ? supabase.from("goal_members").select("user_id").eq("goal_id", goalId)
        : Promise.resolve({ data: null }),
    ]);

  const amountText = formatVND(Math.abs(Number(updated.amount) || 0));
  const goalName = goalInfo?.name ?? "gia đình";

  if (decision === "VERIFIED") {
    const notifyJobs: Array<Promise<void>> = [];

    if (updated.user_id && updated.user_id !== user.id) {
      notifyJobs.push(
        sendGoalNotificationBestEffort(supabase, {
          goalId,
          recipientIds: [updated.user_id],
          type: "ENTRY_CONFIRMED",
          title: "Khoản góp của bạn đã được xác nhận",
          body: `${reviewerName} đã xác nhận +${amountText} trong quỹ "${goalName}".`,
          link: `/goals/${goalId}`,
        })
      );
    }

    const otherMemberIds = (allMembers ?? [])
      .map((m) => m.user_id)
      .filter((id) => id !== user.id && id !== updated.user_id);

    if (otherMemberIds.length > 0) {
      notifyJobs.push(
        sendGoalNotificationBestEffort(supabase, {
          goalId,
          recipientIds: otherMemberIds,
          type: "GOAL_UPDATE",
          title: `${contributorName} vừa góp +${amountText}`,
          body: `Vào quỹ "${goalName}" — đã được ${reviewerName} xác nhận.`,
          link: `/goals/${goalId}`,
        })
      );
    }

    await Promise.allSettled(notifyJobs);
  } else if (updated.user_id && updated.user_id !== user.id) {
    await sendGoalNotificationBestEffort(supabase, {
      goalId,
      recipientIds: [updated.user_id],
      type: "ENTRY_REJECTED",
      title: "Khoản đóng góp chưa được duyệt",
      body: `${reviewerName} đã từ chối khoản ${amountText} trong quỹ "${goalName}". Vui lòng kiểm tra lại.`,
      link: `/goals/${goalId}`,
    });
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");

  return {
    status: "success",
    message:
      decision === "VERIFIED"
        ? "Đã xác nhận nhận được tiền!"
        : "Đã từ chối khoản này.",
  };
}

export async function createAdjustmentEntryAction(payload: {
  goalId: string;
  referenceEntryId: string;
  direction: "ADD" | "SUBTRACT";
  amount: number;
  transactionDate: string;
  note: string;
  idempotencyKey: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = createAdjustmentSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin bút toán điều chỉnh.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const {
    goalId,
    referenceEntryId,
    direction,
    amount,
    transactionDate,
    note,
    idempotencyKey,
  } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership || (membership.role !== "OWNER" && membership.role !== "TREASURER")) {
    return {
      status: "error",
      message: "Chỉ Chủ quỹ hoặc Thủ quỹ mới có thể tạo bút toán điều chỉnh.",
    };
  }

  const { data: refEntry } = await supabase
    .from("ledger_entries")
    .select("id")
    .eq("id", referenceEntryId)
    .eq("goal_id", goalId)
    .maybeSingle();

  if (!refEntry) {
    return {
      status: "error",
      message: "Không tìm thấy giao dịch gốc cần điều chỉnh.",
    };
  }

  const signedAmount =
    direction === "SUBTRACT" ? -Math.abs(amount) : Math.abs(amount);

  const { error } = await supabase.from("ledger_entries").insert({
    goal_id: goalId,
    user_id: user.id,
    amount: signedAmount,
    type: "ADJUSTMENT",
    status: "PENDING",
    note,
    transaction_date: transactionDate,
    reference_entry_id: referenceEntryId,
    idempotency_key: idempotencyKey,
  });

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể tạo bút toán điều chỉnh."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");

  return {
    status: "success",
    message:
      "Đã tạo bút toán điều chỉnh ở trạng thái Chờ duyệt. Hãy bấm Duyệt để áp dụng vào số dư.",
  };
}

export async function getReceiptSignedUrlAction(payload: {
  goalId: string;
  receiptPath: string;
}): Promise<ActionResult<{ signedUrl: string }>> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { goalId, receiptPath } = payload;
  if (!isValidReceiptPath(receiptPath, goalId)) {
    return {
      status: "error",
      message: "Đường dẫn biên lai không hợp lệ.",
    };
  }

  const { data: membership } = await auth.supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (!membership) {
    return {
      status: "error",
      message: "Bạn không có quyền xem biên lai của quỹ này.",
    };
  }

  const { data, error } = await auth.supabase.storage
    .from("receipts")
    .createSignedUrl(receiptPath, 60);

  if (error || !data?.signedUrl) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể tạo liên kết xem biên lai."),
    };
  }

  return {
    status: "success",
    data: { signedUrl: data.signedUrl },
  };
}

export async function saveSimpleMonthlyTargetAction(payload: {
  goalId: string;
  monthlyAmount: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = simpleMonthlyTargetSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Số tiền góp dự kiến chưa hợp lệ.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { goalId, monthlyAmount } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { status: "error", message: "Bạn không thuộc quỹ này." };
  }
  if (membership.role === "VIEWER") {
    return {
      status: "error",
      message: "Tài khoản Chỉ xem không đặt mức góp dự kiến.",
    };
  }

  const { data: existingRows, error: fetchError } = await supabase
    .from("contribution_phases")
    .select("id")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .order("start_month", { ascending: true });

  if (fetchError) {
    return {
      status: "error",
      message: mapDatabaseError(fetchError, "Không thể lưu mức góp dự kiến."),
    };
  }

  if (existingRows && existingRows.length > 0) {
    const primaryId = existingRows[0].id;
    const { error: updateError } = await supabase
      .from("contribution_phases")
      .update({
        label: "Mức góp hằng tháng",
        start_month: 1,
        end_month: null,
        monthly_amount: monthlyAmount,
      })
      .eq("id", primaryId)
      .eq("goal_id", goalId)
      .eq("user_id", user.id);

    if (updateError) {
      return {
        status: "error",
        message: mapDatabaseError(updateError, "Không thể cập nhật mức góp."),
      };
    }

    // Gọn dữ liệu về đúng 1 con số duy nhất nếu trước đó có nhiều dòng cũ
    if (existingRows.length > 1) {
      const extraIds = existingRows.slice(1).map((r) => r.id);
      await supabase
        .from("contribution_phases")
        .delete()
        .in("id", extraIds)
        .eq("user_id", user.id);
    }
  } else {
    const { error: insertError } = await supabase
      .from("contribution_phases")
      .insert({
        goal_id: goalId,
        user_id: user.id,
        label: "Mức góp hằng tháng",
        start_month: 1,
        end_month: null,
        monthly_amount: monthlyAmount,
      });

    if (insertError) {
      return {
        status: "error",
        message: mapDatabaseError(insertError, "Không thể lưu mức góp dự kiến."),
      };
    }
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã cập nhật mức góp dự kiến mỗi tháng!",
  };
}

export async function savePhaseAction(payload: {
  id?: string;
  goalId: string;
  label?: string;
  startMonth: number;
  endMonth: number | null;
  monthlyAmount: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = savePhaseSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin giai đoạn.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { id, goalId, label, startMonth, endMonth, monthlyAmount } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return {
      status: "error",
      message: "Bạn không thuộc quỹ này.",
    };
  }

  if (membership.role === "VIEWER") {
    return {
      status: "error",
      message: "Tài khoản Chỉ xem không thể chỉnh cam kết đóng góp.",
    };
  }

  if (id) {
    const { data: updated, error } = await supabase
      .from("contribution_phases")
      .update({
        label: label?.trim() || null,
        start_month: startMonth,
        end_month: endMonth,
        monthly_amount: monthlyAmount,
      })
      .eq("id", id)
      .eq("goal_id", goalId)
      .eq("user_id", user.id)
      .select("id")
      .maybeSingle();

    if (error) {
      return {
        status: "error",
        message: mapDatabaseError(error, "Không thể cập nhật giai đoạn."),
      };
    }
    if (!updated) {
      return {
        status: "error",
        message: "Không tìm thấy giai đoạn của bạn để cập nhật.",
      };
    }
  } else {
    const { error } = await supabase.from("contribution_phases").insert({
      goal_id: goalId,
      user_id: user.id,
      label: label?.trim() || null,
      start_month: startMonth,
      end_month: endMonth,
      monthly_amount: monthlyAmount,
    });

    if (error) {
      return {
        status: "error",
        message: mapDatabaseError(error, "Không thể thêm giai đoạn mới."),
      };
    }
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: id ? "Đã cập nhật giai đoạn cam kết." : "Đã thêm giai đoạn cam kết.",
  };
}

export async function deletePhaseAction(payload: {
  goalId: string;
  phaseId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { goalId, phaseId } = payload;
  const { error } = await auth.supabase
    .from("contribution_phases")
    .delete()
    .eq("id", phaseId)
    .eq("goal_id", goalId)
    .eq("user_id", auth.user.id);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể xóa giai đoạn."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã xóa giai đoạn cam kết.",
  };
}

export async function toggleEntryReactionAction(payload: {
  goalId: string;
  entryId: string;
  emoji: "heart" | "clap" | "fire";
}): Promise<ActionResult<{ active: boolean }>> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { supabase, user } = auth;
  const { goalId, entryId, emoji } = payload;

  if (emoji !== "heart" && emoji !== "clap" && emoji !== "fire") {
    return { status: "error", message: "Cảm xúc không hợp lệ." };
  }

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return { status: "error", message: "Bạn không thuộc quỹ này." };
  }

  const { data: entry } = await supabase
    .from("ledger_entries")
    .select("id, status, user_id, amount")
    .eq("id", entryId)
    .eq("goal_id", goalId)
    .maybeSingle();

  if (!entry || entry.status !== "VERIFIED") {
    return {
      status: "error",
      message: "Chỉ có thể thả cảm xúc cho khoản đã xác nhận.",
    };
  }

  const { data: existing } = await supabase
    .from("entry_reactions")
    .select("id")
    .eq("entry_id", entryId)
    .eq("user_id", user.id)
    .eq("emoji", emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("entry_reactions")
      .delete()
      .eq("id", existing.id)
      .eq("user_id", user.id);

    if (error) {
      return {
        status: "error",
        message: mapDatabaseError(error, "Không thể bỏ cảm xúc."),
      };
    }

    revalidatePath(`/goals/${goalId}`);
    return { status: "success", data: { active: false } };
  }

  const { error } = await supabase.from("entry_reactions").insert({
    entry_id: entryId,
    user_id: user.id,
    emoji,
  });

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể thả cảm xúc."),
    };
  }

  if (entry.user_id && entry.user_id !== user.id) {
    const emojiLabel =
      emoji === "heart" ? "thả tim ❤️" : emoji === "clap" ? "vỗ tay 👏" : "tiếp lửa 🔥";
    const senderName = await getDisplayNameForUser(supabase, user.id);
    await sendGoalNotificationBestEffort(supabase, {
      goalId,
      recipientIds: [entry.user_id],
      type: "REACTION",
      title: `${senderName} đã ${emojiLabel}`,
      body: `Động viên khoản ${formatVND(Math.abs(Number(entry.amount) || 0))} của bạn.`,
      link: `/goals/${goalId}`,
    });
  }

  revalidatePath(`/goals/${goalId}`);
  return { status: "success", data: { active: true } };
}

export async function saveMilestoneAction(payload: {
  id?: string;
  goalId: string;
  title: string;
  targetAmount: number;
  sortOrder?: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = saveMilestoneSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin cột mốc.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { supabase, user } = auth;
  const { id, goalId, title, targetAmount, sortOrder } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có thể chỉnh sửa cột mốc.",
    };
  }

  if (id) {
    const { error } = await supabase
      .from("goal_milestones")
      .update({
        title,
        target_amount: targetAmount,
        ...(sortOrder !== undefined ? { sort_order: sortOrder } : {}),
      })
      .eq("id", id)
      .eq("goal_id", goalId);

    if (error) {
      return {
        status: "error",
        message: mapDatabaseError(error, "Không thể cập nhật cột mốc."),
      };
    }
  } else {
    const { error } = await supabase.from("goal_milestones").insert({
      goal_id: goalId,
      title,
      target_amount: targetAmount,
      sort_order: sortOrder ?? 0,
    });

    if (error) {
      return {
        status: "error",
        message: mapDatabaseError(error, "Không thể thêm cột mốc mới."),
      };
    }
  }

  revalidatePath(`/goals/${goalId}`);
  return {
    status: "success",
    message: id ? "Đã cập nhật cột mốc!" : "Đã thêm cột mốc mới!",
  };
}

export async function deleteMilestoneAction(payload: {
  goalId: string;
  milestoneId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = deleteMilestoneSchema.safeParse(payload);
  if (!parsed.success) {
    return { status: "error", message: "Yêu cầu xóa cột mốc không hợp lệ." };
  }

  const { supabase, user } = auth;
  const { goalId, milestoneId } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có thể xóa cột mốc.",
    };
  }

  const { error } = await supabase
    .from("goal_milestones")
    .delete()
    .eq("id", milestoneId)
    .eq("goal_id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể xóa cột mốc."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  return { status: "success", message: "Đã xóa cột mốc." };
}

export async function seedDefaultMilestonesAction(payload: {
  goalId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { supabase, user } = auth;
  const { goalId } = payload;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới có thể tạo cột mốc mẫu.",
    };
  }

  const [{ data: goalInfo }, { count }] = await Promise.all([
    supabase
      .from("goals")
      .select("category, target_amount")
      .eq("id", goalId)
      .maybeSingle(),
    supabase
      .from("goal_milestones")
      .select("id", { count: "exact", head: true })
      .eq("goal_id", goalId),
  ]);

  if (!goalInfo) {
    return { status: "error", message: "Không tìm thấy quỹ." };
  }

  if ((count ?? 0) > 0) {
    return {
      status: "error",
      message: "Quỹ đã có sẵn cột mốc. Bạn có thể sửa hoặc thêm mốc mới.",
    };
  }

  const defaults = buildDefaultMilestones(
    goalInfo.category,
    Number(goalInfo.target_amount)
  );
  const { error } = await supabase.from("goal_milestones").insert(
    defaults.map((m) => ({
      goal_id: goalId,
      title: m.title,
      target_amount: m.targetAmount,
      sort_order: m.sortOrder,
    }))
  );

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể tạo 4 cột mốc mẫu."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  return { status: "success", message: "Đã tạo nhanh 4 cột mốc hành trình!" };
}

export async function updateReminderDayAction(payload: {
  goalId: string;
  reminderDay: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = updateReminderDaySchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Ngày nhắc không hợp lệ.",
    };
  }

  const { supabase, user } = auth;
  const { goalId, reminderDay } = parsed.data;

  const { data: membership } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    !membership ||
    (membership.role !== "OWNER" && membership.role !== "TREASURER")
  ) {
    return {
      status: "error",
      message: "Chỉ Trưởng quỹ hoặc Thủ quỹ mới lưu ngày nhắc mặc định của quỹ.",
    };
  }

  const { error } = await supabase
    .from("goals")
    .update({ reminder_day: reminderDay })
    .eq("id", goalId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể cập nhật ngày nhắc hằng tháng."),
    };
  }

  revalidatePath(`/goals/${goalId}`);
  return {
    status: "success",
    message: `Đã lưu ngày nhắc mặc định là ngày ${reminderDay} hằng tháng.`,
  };
}

export async function markNotificationsReadAction(payload?: {
  notificationId?: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { supabase, user } = auth;
  let query = supabase
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", user.id);

  if (payload?.notificationId) {
    query = query.eq("id", payload.notificationId);
  } else {
    query = query.eq("is_read", false);
  }

  const { error } = await query;
  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể đánh dấu đã đọc."),
    };
  }

  return { status: "success" };
}

export async function updateMemberRoleAction(payload: {
  goalId: string;
  targetUserId: string;
  role: "TREASURER" | "MEMBER" | "VIEWER";
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = updateMemberRoleSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Thông tin phân quyền không hợp lệ.",
    };
  }

  const { supabase, user } = auth;
  const { goalId, targetUserId, role } = parsed.data;

  if (targetUserId === user.id) {
    return {
      status: "error",
      message: "Chủ quỹ không thể tự hạ vai trò của chính mình.",
    };
  }

  const { data: caller } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!caller || caller.role !== "OWNER") {
    return {
      status: "error",
      message: "Chỉ Chủ quỹ mới có quyền thay đổi vai trò thành viên.",
    };
  }

  const { data: target } = await supabase
    .from("goal_members")
    .select("role")
    .eq("goal_id", goalId)
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (!target) {
    return {
      status: "error",
      message: "Không tìm thấy thành viên trong quỹ.",
    };
  }

  if (target.role === "OWNER") {
    return {
      status: "error",
      message: "Không thể thay đổi vai trò của Chủ quỹ khác.",
    };
  }

  const { error } = await supabase
    .from("goal_members")
    .update({ role })
    .eq("goal_id", goalId)
    .eq("user_id", targetUserId);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể cập nhật vai trò."),
    };
  }

  revalidatePath(`/goals/${goalId}`);

  return {
    status: "success",
    message: "Đã cập nhật vai trò thành viên.",
  };
}
