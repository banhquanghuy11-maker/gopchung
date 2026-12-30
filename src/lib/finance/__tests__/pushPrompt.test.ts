import { describe, expect, it } from "vitest";
import {
  PUSH_PROMPT_COOLDOWN_MS,
  getEntryPromptType,
  isPushPromptAllowedPath,
  isPushPromptDismissed,
  type EntryPromptState,
} from "../../pushPrompt";

const BASE_STATE: EntryPromptState = {
  pathname: "/dashboard",
  onboardingDone: true,
  isInAppBrowser: false,
  installDismissed: false,
  platform: "android",
  isStandalone: false,
  pushSupported: true,
  pushPermission: "default",
  isPushSubscribed: false,
  pushPromptDismissed: false,
  pushPromptSessionDismissed: false,
};

describe("pushPrompt helpers", () => {
  it("isPushPromptAllowedPath chỉ cho phép trang đã đăng nhập phù hợp", () => {
    expect(isPushPromptAllowedPath("/dashboard")).toBe(true);
    expect(isPushPromptAllowedPath("/goals/abc-123")).toBe(true);
    expect(isPushPromptAllowedPath("/budget")).toBe(true);
    expect(isPushPromptAllowedPath("/profile")).toBe(true);

    expect(isPushPromptAllowedPath("/")).toBe(false);
    expect(isPushPromptAllowedPath("/login")).toBe(false);
    expect(isPushPromptAllowedPath("/register")).toBe(false);
    expect(isPushPromptAllowedPath("/forgot-password")).toBe(false);
    expect(isPushPromptAllowedPath("/reset-password")).toBe(false);
    expect(isPushPromptAllowedPath("/auth/callback")).toBe(false);
    expect(isPushPromptAllowedPath("/join/ABCD1234")).toBe(false);
  });

  it("isPushPromptDismissed kiểm tra đúng cooldown 3 ngày và never", () => {
    const now = 1_700_000_000_000;
    expect(isPushPromptDismissed(null, now)).toBe(false);
    expect(isPushPromptDismissed("never", now)).toBe(true);
    expect(isPushPromptDismissed(String(now - PUSH_PROMPT_COOLDOWN_MS + 1000), now)).toBe(true);
    expect(isPushPromptDismissed(String(now - PUSH_PROMPT_COOLDOWN_MS - 1000), now)).toBe(false);
    expect(isPushPromptDismissed("invalid", now)).toBe(false);
  });

  it("getEntryPromptType ưu tiên chính xác onboarding -> in_app_browser -> install_pwa -> push_soft_prompt -> none", () => {
    // Route bị loại trừ luôn trả về none
    expect(getEntryPromptType({ ...BASE_STATE, pathname: "/", onboardingDone: false })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, pathname: "/join/XYZ123", onboardingDone: false })).toBe("none");

    // 1. Onboarding luôn ưu tiên cao nhất
    expect(
      getEntryPromptType({
        ...BASE_STATE,
        onboardingDone: false,
        isInAppBrowser: true,
        platform: "ios",
      })
    ).toBe("onboarding");

    // 2. Trình duyệt nhúng Zalo/FB
    expect(
      getEntryPromptType({
        ...BASE_STATE,
        isInAppBrowser: true,
        platform: "ios",
      })
    ).toBe("in_app_browser");

    // 3. iOS chưa cài ra màn hình chính (chưa denied, chưa subscribe, chưa dismissed)
    expect(
      getEntryPromptType({
        ...BASE_STATE,
        platform: "ios",
        isStandalone: false,
      })
    ).toBe("install_pwa");

    // Nếu iOS đã cài standalone thì chuyển sang push_soft_prompt
    expect(
      getEntryPromptType({
        ...BASE_STATE,
        platform: "ios",
        isStandalone: true,
      })
    ).toBe("push_soft_prompt");

    // 4. Android/Desktop hỗ trợ Push, default, chưa subscribe
    expect(getEntryPromptType(BASE_STATE)).toBe("push_soft_prompt");

    // 5. Các trường hợp trả về none
    expect(getEntryPromptType({ ...BASE_STATE, pushPermission: "denied" })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, pushPermission: "granted" })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, isPushSubscribed: true })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, pushPromptDismissed: true })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, pushPromptSessionDismissed: true })).toBe("none");
    expect(getEntryPromptType({ ...BASE_STATE, pushSupported: false })).toBe("none");
  });
});
