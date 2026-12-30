import crypto from "node:crypto";
import { computeGoalFinancials, resolveEntryType } from "@/lib/finance/goalHelpers";
import type { GoalMemberRole, LedgerEntryRow } from "@/types/database";

export interface VietnamDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  periodMonth: string; // YYYY-MM
}

/**
 * Lấy ngày/tháng/năm hiện tại (hoặc từ chuỗi timestamp UTC) theo múi giờ Việt Nam (Asia/Ho_Chi_Minh).
 * VD: 2026-12-31T17:00:00Z -> { year: 2027, month: 1, day: 1, periodMonth: "2027-01" }.
 */
export function getVietnamDateParts(now: Date = new Date()): VietnamDateParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value ?? "0");
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "0");
  const day = Number(parts.find((p) => p.type === "day")?.value ?? "0");
  const periodMonth = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;

  return { year, month, day, periodMonth };
}

/**
 * Trích xuất periodMonth ('YYYY-MM') theo múi giờ Việt Nam cho cả DATE ('YYYY-MM-DD') lẫn TIMESTAMPTZ.
 */
export function getEntryVietnamPeriodMonth(dateStr: string): string {
  const trimmed = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed.slice(0, 7);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed.slice(0, 7);
  }
  return getVietnamDateParts(parsed).periodMonth;
}

/**
 * So sánh Bearer token an toàn bằng crypto.timingSafeEqual chống timing attack.
 */
export function verifyBearerSecret(
  authHeader: string | null | undefined,
  expectedSecret: string | undefined
): boolean {
  if (!expectedSecret || !expectedSecret.trim()) {
    return false;
  }
  if (!authHeader || typeof authHeader !== "string") {
    return false;
  }
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    return false;
  }

  const providedBuf = Buffer.from(match[1].trim(), "utf8");
  const expectedBuf = Buffer.from(expectedSecret.trim(), "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export interface SelectMembersToRemindInput {
  goalStatus: string;
  targetAmount: number;
  entries: Array<
    Pick<LedgerEntryRow, "user_id" | "amount" | "status" | "transaction_date"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >;
  members: Array<{ user_id: string; role?: GoalMemberRole }>;
  periodMonth: string;
  alreadyLoggedUserIds: Iterable<string>;
}

export interface SelectMembersToRemindResult {
  skipReason: "inactive" | "completed" | null;
  currentBalance: number;
  userIdsToRemind: string[];
  skippedAlreadyContributed: number;
  skippedAlreadyLogged: number;
}

/**
 * Lọc danh sách user cần nhận lời nhắc đóng quỹ trong kỳ `periodMonth`.
 * - Bỏ qua quỹ đã lưu trữ/không còn ACTIVE.
 * - Bỏ qua quỹ đã đạt/vượt 100% mục tiêu.
 * - Bỏ qua thành viên chỉ xem (VIEWER), người đã có CONTRIBUTION (VERIFIED hoặc PENDING) trong tháng,
 *   và người đã có log nhắc trong `goal_reminder_logs`.
 */
export function selectMembersToRemind(
  input: SelectMembersToRemindInput
): SelectMembersToRemindResult {
  const { currentBalance } = computeGoalFinancials(input.entries);
  const status = String(input.goalStatus || "").toUpperCase();

  if (status && status !== "ACTIVE") {
    return {
      skipReason: "inactive",
      currentBalance,
      userIdsToRemind: [],
      skippedAlreadyContributed: 0,
      skippedAlreadyLogged: 0,
    };
  }

  if (input.targetAmount > 0 && currentBalance >= input.targetAmount) {
    return {
      skipReason: "completed",
      currentBalance,
      userIdsToRemind: [],
      skippedAlreadyContributed: 0,
      skippedAlreadyLogged: 0,
    };
  }

  const contributedUsers = new Set<string>();
  for (const entry of input.entries) {
    if (entry.status !== "VERIFIED" && entry.status !== "PENDING") {
      continue;
    }
    if (resolveEntryType(entry) !== "CONTRIBUTION") {
      continue;
    }
    if (getEntryVietnamPeriodMonth(entry.transaction_date) === input.periodMonth) {
      contributedUsers.add(entry.user_id);
    }
  }

  const loggedSet = new Set(input.alreadyLoggedUserIds);
  const userIdsToRemind: string[] = [];
  const seen = new Set<string>();
  let skippedAlreadyContributed = 0;
  let skippedAlreadyLogged = 0;

  for (const member of input.members) {
    if (member.role === "VIEWER") {
      continue;
    }
    const uid = member.user_id;
    if (!uid || seen.has(uid)) {
      continue;
    }
    seen.add(uid);

    if (contributedUsers.has(uid)) {
      skippedAlreadyContributed += 1;
      continue;
    }
    if (loggedSet.has(uid)) {
      skippedAlreadyLogged += 1;
      continue;
    }
    userIdsToRemind.push(uid);
  }

  return {
    skipReason: null,
    currentBalance,
    userIdsToRemind,
    skippedAlreadyContributed,
    skippedAlreadyLogged,
  };
}

/**
 * Nội dung nhắc nhẹ hằng tháng: ấm áp, không gây áp lực, không lộ số tiền riêng tư.
 */
export function buildReminderMessage(
  goalName: string,
  dayOfMonth: number
): { title: string; body: string } {
  const safeName = goalName.trim() || "gia đình";
  const safeDay = Math.max(1, Math.min(28, Math.floor(dayOfMonth)));
  return {
    title: "Nhắc nhẹ góp quỹ",
    body: `Hôm nay là ngày ${safeDay} — nếu tiện bạn ghé quỹ ${safeName} góp nhịp tháng này nhé.`,
  };
}
