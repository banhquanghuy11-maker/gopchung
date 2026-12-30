import { describe, expect, it } from "vitest";
import {
  detectInAppBrowserFromUA,
  detectIosNonSafariFromUA,
  detectPlatformFromUA,
  isAutoOnboardingAllowedPath,
  isInstallBannerAllowedPath,
  isInstallDismissedValue,
} from "@/hooks/usePwaInstall";

describe("usePwaInstall detection helpers", () => {
  it("detectPlatformFromUA nhận diện chính xác iOS, iPadOS, Android và Desktop", () => {
    expect(
      detectPlatformFromUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15"
      )
    ).toBe("ios");
    expect(
      detectPlatformFromUA(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15",
        5
      )
    ).toBe("ios");
    expect(
      detectPlatformFromUA(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0"
      )
    ).toBe("android");
    expect(
      detectPlatformFromUA(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0",
        0
      )
    ).toBe("desktop");
  });

  it("detectInAppBrowserFromUA phát hiện Zalo, Facebook, Instagram và Line", () => {
    expect(
      detectInAppBrowserFromUA("Mozilla/5.0 (iPhone; ...) Zalo/24.04.01")
    ).toBe(true);
    expect(
      detectInAppBrowserFromUA("Mozilla/5.0 [FBAN/FBIOS;FBAV/455.0.0.0]")
    ).toBe(true);
    expect(
      detectInAppBrowserFromUA("Mozilla/5.0 (Linux; Android 14) Instagram 320")
    ).toBe(true);
    expect(
      detectInAppBrowserFromUA("Mozilla/5.0 (iPhone; ...) Line/14.3")
    ).toBe(true);
    expect(
      detectInAppBrowserFromUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Safari/605.1.15"
      )
    ).toBe(false);
  });

  it("detectIosNonSafariFromUA nhận diện Chrome/Firefox/Edge trên iOS", () => {
    expect(
      detectIosNonSafariFromUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) CriOS/124.0 Mobile"
      )
    ).toBe(true);
    expect(
      detectIosNonSafariFromUA(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Safari/605.1.15"
      )
    ).toBe(false);
  });

  it("isInstallDismissedValue kiểm tra đúng mốc 3 ngày và never", () => {
    const now = 1_700_000_000_000;
    expect(isInstallDismissedValue(null, now)).toBe(false);
    expect(isInstallDismissedValue("never", now)).toBe(true);
    expect(isInstallDismissedValue(String(now - 2 * 24 * 60 * 60 * 1000), now)).toBe(
      true
    );
    expect(isInstallDismissedValue(String(now - 4 * 24 * 60 * 60 * 1000), now)).toBe(
      false
    );
    expect(isInstallDismissedValue("invalid", now)).toBe(false);
  });

  it("quy tắc route không cản /join/[code] và các trang /auth", () => {
    expect(isAutoOnboardingAllowedPath("/")).toBe(true);
    expect(isAutoOnboardingAllowedPath("/dashboard")).toBe(true);
    expect(isAutoOnboardingAllowedPath("/goals/abc-123")).toBe(true);
    expect(isAutoOnboardingAllowedPath("/join/ABCD1234")).toBe(false);
    expect(isAutoOnboardingAllowedPath("/auth/callback")).toBe(false);
    expect(isAutoOnboardingAllowedPath("/reset-password")).toBe(false);

    expect(isInstallBannerAllowedPath("/dashboard")).toBe(true);
    expect(isInstallBannerAllowedPath("/join/ABCD1234")).toBe(false);
    expect(isInstallBannerAllowedPath("/auth/callback")).toBe(false);
    expect(isInstallBannerAllowedPath("/reset-password")).toBe(false);
  });
});
