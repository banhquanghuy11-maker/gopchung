import type { PwaPlatform } from "@/hooks/usePwaInstall";

export const PUSH_PROMPT_DISMISSED_KEY = "conest_push_prompt_dismissed_at";
export const PUSH_PROMPT_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;

export type EntryPromptType =
  | "none"
  | "onboarding"
  | "in_app_browser"
  | "install_pwa"
  | "push_soft_prompt";

export interface EntryPromptState {
  pathname: string;
  onboardingDone: boolean;
  isInAppBrowser: boolean;
  installDismissed: boolean;
  platform: PwaPlatform;
  isStandalone: boolean;
  pushSupported: boolean;
  pushPermission: NotificationPermission | "unsupported";
  isPushSubscribed: boolean;
  pushPromptDismissed: boolean;
  pushPromptSessionDismissed?: boolean;
}

/**
 * Chỉ hiển thị các đề xuất ngữ cảnh trên trang đã đăng nhập phù hợp.
 * Không cản luồng tại /, /login, /register, /forgot-password, /reset-password, /auth/callback, /join/*.
 */
export function isPushPromptAllowedPath(pathname: string): boolean {
  if (
    pathname === "/dashboard" ||
    pathname === "/budget" ||
    pathname === "/profile"
  ) {
    return true;
  }
  if (pathname.startsWith("/goals/")) {
    return true;
  }
  return false;
}

/**
 * Kiểm tra trạng thái tạm ẩn của soft prompt thông báo đẩy:
 * - "never" -> luôn ẩn (vẫn bật được thủ công ở Chuông & /profile)
 * - timestamp trong vòng 3 ngày -> tạm ẩn
 * - còn lại -> cho phép gợi ý lại
 */
export function isPushPromptDismissed(
  rawValue: string | null,
  nowMs = Date.now()
): boolean {
  if (!rawValue) {
    return false;
  }
  if (rawValue === "never") {
    return true;
  }
  const ts = Number(rawValue);
  if (!Number.isFinite(ts) || ts <= 0) {
    return false;
  }
  return nowMs - ts < PUSH_PROMPT_COOLDOWN_MS;
}

/**
 * Chọn DUY NHẤT 1 loại đề xuất ưu tiên cao nhất tại một thời điểm
 * để tuyệt đối không bao giờ bật chồng nhiều popup/banner lên nhau.
 */
export function getEntryPromptType(state: EntryPromptState): EntryPromptType {
  if (!isPushPromptAllowedPath(state.pathname)) {
    return "none";
  }

  // 1. Chưa xem xong hướng dẫn lần đầu
  if (!state.onboardingDone) {
    return "onboarding";
  }

  // 2. Đang mở bằng trình duyệt nhúng Zalo/Facebook/Messenger...
  if (state.isInAppBrowser && !state.installDismissed) {
    return "in_app_browser";
  }

  // 3. iOS chưa ghim ra màn hình chính (bắt buộc cài PWA trước khi xin quyền push)
  if (
    !state.isPushSubscribed &&
    state.pushPermission !== "denied" &&
    state.platform === "ios" &&
    !state.isStandalone &&
    !state.installDismissed
  ) {
    return "install_pwa";
  }

  // 4. Thiết bị hỗ trợ Web Push, quyền 'default', chưa subscribe và không trong cooldown
  if (
    state.pushSupported &&
    state.pushPermission === "default" &&
    !state.isPushSubscribed &&
    !state.pushPromptDismissed &&
    !state.pushPromptSessionDismissed
  ) {
    return "push_soft_prompt";
  }

  return "none";
}
