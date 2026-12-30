import type { GoalMemberRole } from "@/types/database";

/**
 * Kiểm tra endpoint push subscription hợp lệ (chỉ chấp nhận HTTPS).
 */
export function isValidHttpsEndpoint(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== "string") {
    return false;
  }
  const trimmed = endpoint.trim();
  if (!trimmed.startsWith("https://") || trimmed.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Chỉ chấp nhận đường dẫn nội bộ bắt đầu bằng "/" (chống open-redirect).
 */
export function sanitizeInternalLink(
  link: unknown,
  fallback = "/dashboard"
): string {
  if (typeof link !== "string") {
    return fallback;
  }
  const trimmed = link.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Lọc danh sách người nhận:
 * - Loại trùng
 * - Chỉ giữ user thuộc goal_members của quỹ
 * - Loại bỏ người gọi / các user trong danh sách exclude
 */
export function filterPushRecipients(params: {
  recipientIds: string[];
  validMemberIds: Iterable<string>;
  excludeIds?: Iterable<string>;
}): string[] {
  const memberSet = new Set(params.validMemberIds);
  const excludeSet = new Set(params.excludeIds ?? []);
  const result = new Set<string>();

  for (const rawId of params.recipientIds) {
    const id = typeof rawId === "string" ? rawId.trim() : "";
    if (!id || excludeSet.has(id) || !memberSet.has(id)) {
      continue;
    }
    result.add(id);
  }

  return Array.from(result);
}

/**
 * Kiểm tra quyền gửi từng loại thông báo qua /api/push/send.
 */
export function canSendPushEvent(
  role: GoalMemberRole | null | undefined,
  eventType: string
): boolean {
  if (!role) {
    return false;
  }
  if (eventType === "ENTRY_CONFIRMED" || eventType === "ENTRY_REJECTED") {
    return role === "OWNER" || role === "TREASURER";
  }
  return true;
}
