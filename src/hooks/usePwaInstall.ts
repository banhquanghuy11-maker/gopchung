"use client";

import * as React from "react";

export type PwaPlatform = "ios" | "android" | "desktop";

export const ONBOARDING_STORAGE_KEY = "conest_onboarding_done";
export const INSTALL_DISMISSED_STORAGE_KEY = "conest_install_dismissed_at";
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const GUIDE_SYNC_EVENT = "conest-guide-storage-change";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function detectPlatformFromUA(
  ua: string,
  maxTouchPoints = 0
): PwaPlatform {
  if (/iPad|iPhone|iPod/i.test(ua)) {
    return "ios";
  }
  // iPadOS Safari giả lập Macintosh nhưng có cảm ứng đa điểm
  if (/Macintosh/i.test(ua) && maxTouchPoints > 1) {
    return "ios";
  }
  if (/Android/i.test(ua)) {
    return "android";
  }
  return "desktop";
}

export function detectInAppBrowserFromUA(ua: string): boolean {
  return /Zalo|FBAN|FBAV|Instagram|Line/i.test(ua);
}

export function detectIosNonSafariFromUA(
  ua: string,
  maxTouchPoints = 0
): boolean {
  if (detectPlatformFromUA(ua, maxTouchPoints) !== "ios") {
    return false;
  }
  return /CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

export function isInstallDismissedValue(
  rawValue: string | null,
  nowMs = Date.now()
): boolean {
  if (!rawValue) {
    return false;
  }
  if (rawValue === "never") {
    return true;
  }
  const timestamp = Number(rawValue);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return false;
  }
  return nowMs - timestamp < THREE_DAYS_MS;
}

export function isAutoOnboardingAllowedPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/dashboard") {
    return true;
  }
  if (pathname.startsWith("/goals/")) {
    return true;
  }
  return false;
}

export function isInstallBannerAllowedPath(pathname: string): boolean {
  if (
    pathname.startsWith("/auth/") ||
    pathname.startsWith("/join/") ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password"
  ) {
    return false;
  }
  return true;
}

function readGuideFlags(): {
  onboardingDone: boolean;
  installDismissed: boolean;
} {
  if (typeof window === "undefined") {
    return { onboardingDone: true, installDismissed: true };
  }
  try {
    const onboardingDone =
      window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === "true";
    const dismissedRaw = window.localStorage.getItem(
      INSTALL_DISMISSED_STORAGE_KEY
    );
    return {
      onboardingDone,
      installDismissed: isInstallDismissedValue(dismissedRaw),
    };
  } catch {
    return { onboardingDone: true, installDismissed: true };
  }
}

export interface PwaInstallState {
  ready: boolean;
  isStandalone: boolean;
  platform: PwaPlatform;
  isInAppBrowser: boolean;
  isIosNonSafari: boolean;
  canPromptInstall: boolean;
  onboardingDone: boolean;
  installDismissed: boolean;
  triggerNativeInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
  markOnboardingDone: () => void;
  dismissInstallFor3Days: () => void;
  dismissInstallForever: () => void;
}

export function usePwaInstall(): PwaInstallState {
  const [ready, setReady] = React.useState(false);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [platform, setPlatform] = React.useState<PwaPlatform>("desktop");
  const [isInAppBrowser, setIsInAppBrowser] = React.useState(false);
  const [isIosNonSafari, setIsIosNonSafari] = React.useState(false);
  const [canPromptInstall, setCanPromptInstall] = React.useState(false);
  const [onboardingDone, setOnboardingDone] = React.useState(true);
  const [installDismissed, setInstallDismissed] = React.useState(true);

  const deferredPromptRef = React.useRef<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    const syncFlags = () => {
      const flags = readGuideFlags();
      setOnboardingDone(flags.onboardingDone);
      setInstallDismissed(flags.installDismissed);
    };

    const rafId = window.requestAnimationFrame(() => {
      const ua = window.navigator.userAgent || "";
      const touchPoints = window.navigator.maxTouchPoints || 0;
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as NavigatorWithStandalone).standalone === true;

      setIsStandalone(standalone);
      setPlatform(detectPlatformFromUA(ua, touchPoints));
      setIsInAppBrowser(detectInAppBrowserFromUA(ua));
      setIsIosNonSafari(detectIosNonSafariFromUA(ua, touchPoints));
      syncFlags();
      setReady(true);
    });

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setCanPromptInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
      setIsStandalone(true);
    };

    const handleStorageSync = () => {
      syncFlags();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener(GUIDE_SYNC_EVENT, handleStorageSync);
    window.addEventListener("storage", handleStorageSync);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener(GUIDE_SYNC_EVENT, handleStorageSync);
      window.removeEventListener("storage", handleStorageSync);
    };
  }, []);

  const triggerNativeInstall = React.useCallback(async () => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) {
      return "unavailable" as const;
    }
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      deferredPromptRef.current = null;
      setCanPromptInstall(false);
      if (choice.outcome === "accepted") {
        setIsStandalone(true);
      }
      return choice.outcome;
    } catch {
      return "unavailable" as const;
    }
  }, []);

  const markOnboardingDone = React.useCallback(() => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "true");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    setOnboardingDone(true);
    window.dispatchEvent(new Event(GUIDE_SYNC_EVENT));
  }, []);

  const dismissInstallFor3Days = React.useCallback(() => {
    try {
      window.localStorage.setItem(
        INSTALL_DISMISSED_STORAGE_KEY,
        String(Date.now())
      );
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    setInstallDismissed(true);
    window.dispatchEvent(new Event(GUIDE_SYNC_EVENT));
  }, []);

  const dismissInstallForever = React.useCallback(() => {
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_STORAGE_KEY, "never");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    setInstallDismissed(true);
    window.dispatchEvent(new Event(GUIDE_SYNC_EVENT));
  }, []);

  return {
    ready,
    isStandalone,
    platform,
    isInAppBrowser,
    isIosNonSafari,
    canPromptInstall,
    onboardingDone,
    installDismissed,
    triggerNativeInstall,
    markOnboardingDone,
    dismissInstallFor3Days,
    dismissInstallForever,
  };
}
