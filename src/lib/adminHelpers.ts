import { sanitizeInternalLink } from "@/lib/pushSecurity";

export const ADMIN_BROADCAST_LIMITS = {
  titleMin: 2,
  titleMax: 120,
  bodyMin: 2,
  bodyMax: 600,
} as const;

export const FEEDBACK_CATEGORIES = [
  "BUG",
  "FEATURE",
  "GENERAL",
  "OTHER",
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  BUG: "Báo lỗi",
  FEATURE: "Đề xuất tính năng",
  GENERAL: "Góp ý chung",
  OTHER: "Khác",
};

export const FEEDBACK_STATUSES = [
  "NEW",
  "IN_PROGRESS",
  "DONE",
  "IGNORED",
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  NEW: "Mới",
  IN_PROGRESS: "Đang xử lý",
  DONE: "Hoàn thành",
  IGNORED: "Bỏ qua",
};

export interface ValidatedBroadcastPayload {
  title: string;
  body: string;
  link: string;
  audience: "all" | "push_only";
  sendPush: boolean;
}

export function validateBroadcastPayload(raw: {
  title?: unknown;
  body?: unknown;
  link?: unknown;
  audience?: unknown;
  sendPush?: unknown;
}):
  | { ok: true; data: ValidatedBroadcastPayload }
  | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const body = typeof raw.body === "string" ? raw.body.trim() : "";
  const rawLink = typeof raw.link === "string" ? raw.link.trim() : "/dashboard";
  const audience =
    raw.audience === "push_only" || raw.audience === "all"
      ? raw.audience
      : null;
  const sendPush = Boolean(raw.sendPush);

  if (
    title.length < ADMIN_BROADCAST_LIMITS.titleMin ||
    title.length > ADMIN_BROADCAST_LIMITS.titleMax
  ) {
    return {
      ok: false,
      error: `Tiêu đề phải từ ${ADMIN_BROADCAST_LIMITS.titleMin} đến ${ADMIN_BROADCAST_LIMITS.titleMax} ký tự.`,
    };
  }

  if (
    body.length < ADMIN_BROADCAST_LIMITS.bodyMin ||
    body.length > ADMIN_BROADCAST_LIMITS.bodyMax
  ) {
    return {
      ok: false,
      error: `Nội dung phải từ ${ADMIN_BROADCAST_LIMITS.bodyMin} đến ${ADMIN_BROADCAST_LIMITS.bodyMax} ký tự.`,
    };
  }

  if (rawLink && sanitizeInternalLink(rawLink, "") === "") {
    return {
      ok: false,
      error: "Đường dẫn nội bộ phải bắt đầu bằng dấu / (không chấp nhận link ngoài).",
    };
  }

  if (!audience) {
    return {
      ok: false,
      error: "Đối tượng nhận không hợp lệ.",
    };
  }

  return {
    ok: true,
    data: {
      title,
      body,
      link: sanitizeInternalLink(rawLink, "/dashboard"),
      audience,
      sendPush,
    },
  };
}

/**
 * Chặn tuyệt đối quản trị viên tự khóa tài khoản của chính mình.
 */
export function canToggleUserBan(
  adminId: string,
  targetUserId: string
): boolean {
  const a = adminId.trim();
  const t = targetUserId.trim();
  if (!a || !t) {
    return false;
  }
  return a !== t;
}

/**
 * Rút gọn tên hệ điều hành từ chuỗi User-Agent để thống kê thiết bị Web Push.
 */
export function classifyUserAgentOS(
  ua: string | null | undefined
): "iOS" | "Android" | "Windows" | "macOS" | "Linux" | "Khác" {
  if (!ua || typeof ua !== "string") {
    return "Khác";
  }
  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "iOS";
  }
  if (/Android/i.test(ua)) {
    return "Android";
  }
  if (/Windows/i.test(ua)) {
    return "Windows";
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return "macOS";
  }
  if (/Linux/i.test(ua)) {
    return "Linux";
  }
  return "Khác";
}

export interface MonthlySignupPoint {
  monthKey: string; // YYYY-MM
  label: string; // T12
  count: number;
}

export function computeMonthlySignupsChart(
  createdAtList: Array<string | null | undefined>,
  now = new Date()
): MonthlySignupPoint[] {
  const counts = new Map<string, number>();
  for (const raw of createdAtList) {
    if (!raw) continue;
    const key = String(raw).slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(key)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const points: MonthlySignupPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    points.push({
      monthKey,
      label: `T${d.getMonth() + 1}`,
      count: counts.get(monthKey) ?? 0,
    });
  }
  return points;
}
