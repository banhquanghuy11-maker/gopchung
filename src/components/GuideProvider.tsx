"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { InstallInstructionsBlock } from "@/components/InstallInstructionsBlock";
import { OnboardingModal } from "@/components/OnboardingModal";
import { PushPromptBanner } from "@/components/PushPromptBanner";
import { usePwaInstall, type PwaInstallState } from "@/hooks/usePwaInstall";
import {
  getCurrentPushStatus,
  getPushPermissionState,
  getVapidPublicKey,
  isPushSupportedInBrowser,
  syncExistingPushSubscriptionSilently,
} from "@/lib/pushClient";
import {
  PUSH_PROMPT_DISMISSED_KEY,
  getEntryPromptType,
  isPushPromptAllowedPath,
  isPushPromptDismissed,
} from "@/lib/pushPrompt";

type ActiveGuideModal = "none" | "onboarding" | "install";

interface GuideContextValue {
  openOnboarding: () => void;
  openInstallGuide: () => void;
  closeGuide: () => void;
  pwa: PwaInstallState;
}

const GuideContext = React.createContext<GuideContextValue | null>(null);
const PUSH_PROMPT_SYNC_EVENT = "conest-push-prompt-change";

function readPushPromptDismissed(): boolean {
  if (typeof window === "undefined") {
    return true;
  }
  try {
    return isPushPromptDismissed(
      window.localStorage.getItem(PUSH_PROMPT_DISMISSED_KEY)
    );
  } catch {
    return true;
  }
}

interface PushMetaState {
  checked: boolean;
  supported: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
  dismissed: boolean;
}

function GuideAutoController({
  pwa,
  pushMeta,
  sessionDismissed,
  activeModal,
  hasAutoOpenedRef,
  onAutoOpenOnboarding,
  onOpenInstallGuide,
  onDismissPushFor3Days,
  onDismissPushForever,
  onDismissPushSession,
  onPushSubscribed,
}: {
  pwa: PwaInstallState;
  pushMeta: PushMetaState;
  sessionDismissed: boolean;
  activeModal: ActiveGuideModal;
  hasAutoOpenedRef: React.MutableRefObject<boolean>;
  onAutoOpenOnboarding: () => void;
  onOpenInstallGuide: () => void;
  onDismissPushFor3Days: () => void;
  onDismissPushForever: () => void;
  onDismissPushSession: () => void;
  onPushSubscribed: () => void;
}) {
  const pathname = usePathname();
  const [softPromptReady, setSoftPromptReady] = React.useState(false);
  const syncedPathRef = React.useRef<boolean>(false);

  // Tự động đồng bộ subscription âm thầm khi quyền đã 'granted' ở các trang đã đăng nhập
  React.useEffect(() => {
    if (
      syncedPathRef.current ||
      !pushMeta.checked ||
      !isPushPromptAllowedPath(pathname) ||
      pushMeta.permission !== "granted"
    ) {
      return;
    }
    syncedPathRef.current = true;
    void syncExistingPushSubscriptionSilently();
  }, [pathname, pushMeta.checked, pushMeta.permission]);

  const entryPrompt = React.useMemo(() => {
    if (!pwa.ready || !pushMeta.checked) {
      return "none" as const;
    }
    return getEntryPromptType({
      pathname,
      onboardingDone: pwa.onboardingDone,
      isInAppBrowser: pwa.isInAppBrowser,
      installDismissed: pwa.installDismissed,
      platform: pwa.platform,
      isStandalone: pwa.isStandalone,
      pushSupported: pushMeta.supported,
      pushPermission: pushMeta.permission,
      isPushSubscribed: pushMeta.subscribed,
      pushPromptDismissed: pushMeta.dismissed,
      pushPromptSessionDismissed: sessionDismissed,
    });
  }, [pathname, pwa, pushMeta, sessionDismissed]);

  // 1. Tự mở Onboarding đúng 1 lần trên các route đã đăng nhập phù hợp
  React.useEffect(() => {
    if (hasAutoOpenedRef.current || entryPrompt !== "onboarding") {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!hasAutoOpenedRef.current) {
        hasAutoOpenedRef.current = true;
        onAutoOpenOnboarding();
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [entryPrompt, hasAutoOpenedRef, onAutoOpenOnboarding]);

  // 2. Độ trễ 800ms cho PushPromptBanner tránh giật khung lúc vừa mở trang
  React.useEffect(() => {
    if (entryPrompt !== "push_soft_prompt" || activeModal !== "none") {
      const resetId = window.requestAnimationFrame(() =>
        setSoftPromptReady(false)
      );
      return () => window.cancelAnimationFrame(resetId);
    }
    const timer = window.setTimeout(() => {
      setSoftPromptReady(true);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [entryPrompt, activeModal]);

  if (activeModal !== "none") {
    return null;
  }

  if (entryPrompt === "in_app_browser" || entryPrompt === "install_pwa") {
    return (
      <InstallAppBanner
        pwa={pwa}
        mode={entryPrompt}
        onOpenInstallGuide={onOpenInstallGuide}
      />
    );
  }

  if (entryPrompt === "push_soft_prompt" && softPromptReady) {
    return (
      <PushPromptBanner
        onDismissFor3Days={onDismissPushFor3Days}
        onDismissForever={onDismissPushForever}
        onDismissSession={onDismissPushSession}
        onSubscribed={onPushSubscribed}
      />
    );
  }

  return null;
}

export function GuideProvider({ children }: { children: React.ReactNode }) {
  const pwa = usePwaInstall();
  const [activeModal, setActiveModal] = React.useState<ActiveGuideModal>("none");
  const [modalKey, setModalKey] = React.useState(0);
  const [sessionDismissed, setSessionDismissed] = React.useState(false);
  const [pushMeta, setPushMeta] = React.useState<PushMetaState>({
    checked: false,
    supported: false,
    permission: "unsupported",
    subscribed: false,
    dismissed: true,
  });
  const hasAutoOpenedRef = React.useRef(false);

  const refreshPushMeta = React.useCallback(async () => {
    const supported =
      isPushSupportedInBrowser() && Boolean(getVapidPublicKey());
    const permission = getPushPermissionState();
    const status = await getCurrentPushStatus();
    const dismissed = readPushPromptDismissed();

    setPushMeta({
      checked: true,
      supported,
      permission,
      subscribed: status === "subscribed",
      dismissed,
    });
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    let permissionStatusRef: PermissionStatus | null = null;

    const init = async () => {
      const supported =
        isPushSupportedInBrowser() && Boolean(getVapidPublicKey());
      const permission = getPushPermissionState();
      const status = await getCurrentPushStatus();
      const dismissed = readPushPromptDismissed();

      if (!cancelled) {
        setPushMeta({
          checked: true,
          supported,
          permission,
          subscribed: status === "subscribed",
          dismissed,
        });
      }

      // Lắng nghe khi người dùng bật quyền thủ công từ Site Controls của trình duyệt
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.permissions?.query === "function"
      ) {
        try {
          const permStatus = await navigator.permissions.query({
            name: "notifications" as PermissionName,
          });
          if (cancelled) {
            return;
          }
          permissionStatusRef = permStatus;
          permStatus.onchange = () => {
            if (permStatus.state === "granted") {
              void syncExistingPushSubscriptionSilently().then(() => {
                void refreshPushMeta();
              });
            } else {
              void refreshPushMeta();
            }
          };
        } catch {
          // Một số trình duyệt (Safari cũ) không hỗ trợ permissions.query('notifications')
        }
      }
    };

    void init();

    const handleSync = () => {
      void refreshPushMeta();
    };
    window.addEventListener("conest-push-status-change", handleSync);
    window.addEventListener(PUSH_PROMPT_SYNC_EVENT, handleSync);
    window.addEventListener("storage", handleSync);

    return () => {
      cancelled = true;
      if (permissionStatusRef) {
        permissionStatusRef.onchange = null;
      }
      window.removeEventListener("conest-push-status-change", handleSync);
      window.removeEventListener(PUSH_PROMPT_SYNC_EVENT, handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, [refreshPushMeta]);

  const dismissPushFor3Days = React.useCallback(() => {
    try {
      window.localStorage.setItem(
        PUSH_PROMPT_DISMISSED_KEY,
        String(Date.now())
      );
    } catch {
      // Bỏ qua nếu bị chặn
    }
    setPushMeta((prev) => ({ ...prev, dismissed: true }));
    window.dispatchEvent(new Event(PUSH_PROMPT_SYNC_EVENT));
  }, []);

  const dismissPushForever = React.useCallback(() => {
    try {
      window.localStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, "never");
    } catch {
      // Bỏ qua nếu bị chặn
    }
    setPushMeta((prev) => ({ ...prev, dismissed: true }));
    window.dispatchEvent(new Event(PUSH_PROMPT_SYNC_EVENT));
  }, []);

  const dismissPushSession = React.useCallback(() => {
    setSessionDismissed(true);
  }, []);

  const handlePushSubscribed = React.useCallback(() => {
    setPushMeta((prev) => ({
      ...prev,
      permission: "granted",
      subscribed: true,
    }));
  }, []);

  const openOnboarding = React.useCallback(() => {
    hasAutoOpenedRef.current = true;
    setModalKey((k) => k + 1);
    setActiveModal("onboarding");
  }, []);

  const openInstallGuide = React.useCallback(() => {
    hasAutoOpenedRef.current = true;
    setActiveModal("install");
  }, []);

  const closeGuide = React.useCallback(() => {
    setActiveModal("none");
  }, []);

  const canOfferPushInOnboarding =
    pushMeta.checked &&
    pushMeta.supported &&
    pushMeta.permission === "default" &&
    !pushMeta.subscribed &&
    !(pwa.platform === "ios" && !pwa.isStandalone);

  const value = React.useMemo<GuideContextValue>(
    () => ({ openOnboarding, openInstallGuide, closeGuide, pwa }),
    [openOnboarding, openInstallGuide, closeGuide, pwa]
  );

  return (
    <GuideContext.Provider value={value}>
      {children}

      <React.Suspense fallback={null}>
        <GuideAutoController
          pwa={pwa}
          pushMeta={pushMeta}
          sessionDismissed={sessionDismissed}
          activeModal={activeModal}
          hasAutoOpenedRef={hasAutoOpenedRef}
          onAutoOpenOnboarding={openOnboarding}
          onOpenInstallGuide={openInstallGuide}
          onDismissPushFor3Days={dismissPushFor3Days}
          onDismissPushForever={dismissPushForever}
          onDismissPushSession={dismissPushSession}
          onPushSubscribed={handlePushSubscribed}
        />
      </React.Suspense>

      <OnboardingModal
        key={modalKey}
        open={activeModal === "onboarding"}
        onClose={closeGuide}
        pwa={pwa}
        canOfferPush={canOfferPushInOnboarding}
        onDismissPushFor3Days={dismissPushFor3Days}
      />

      <Dialog
        open={activeModal === "install"}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            closeGuide();
          }
        }}
      >
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-lg flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary/12 text-primary">
                <Smartphone className="size-4" />
              </span>
              Cài CoNest lên điện thoại
            </DialogTitle>
            <DialogDescription>
              Hướng dẫn tự nhận diện theo thiết bị bạn đang sử dụng.
            </DialogDescription>
          </DialogHeader>

          <InstallInstructionsBlock pwa={pwa} onInstalled={closeGuide} />

          {!pwa.isStandalone && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
              <button
                type="button"
                onClick={() => {
                  pwa.dismissInstallForever();
                  closeGuide();
                }}
                className="text-xs font-medium text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                Không hiện lại
              </button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  pwa.dismissInstallFor3Days();
                  closeGuide();
                }}
                className="h-9 rounded-xl font-semibold"
              >
                Để sau (3 ngày)
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </GuideContext.Provider>
  );
}

export function useGuide(): GuideContextValue {
  const ctx = React.useContext(GuideContext);
  if (!ctx) {
    throw new Error("useGuide phải được dùng bên trong <GuideProvider>.");
  }
  return ctx;
}
