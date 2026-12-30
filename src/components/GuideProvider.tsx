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
import {
  isAutoOnboardingAllowedPath,
  isInstallBannerAllowedPath,
  usePwaInstall,
  type PwaInstallState,
} from "@/hooks/usePwaInstall";

type ActiveGuideModal = "none" | "onboarding" | "install";

interface GuideContextValue {
  openOnboarding: () => void;
  openInstallGuide: () => void;
  closeGuide: () => void;
  pwa: PwaInstallState;
}

const GuideContext = React.createContext<GuideContextValue | null>(null);

function GuideAutoController({
  pwa,
  activeModal,
  hasAutoOpenedRef,
  onAutoOpenOnboarding,
  onOpenInstallGuide,
}: {
  pwa: PwaInstallState;
  activeModal: ActiveGuideModal;
  hasAutoOpenedRef: React.MutableRefObject<boolean>;
  onAutoOpenOnboarding: () => void;
  onOpenInstallGuide: () => void;
}) {
  const pathname = usePathname();

  // Chỉ tự mở 1 lần cho người dùng mới ở /, /dashboard hoặc /goals/[id] (không cản luồng /join/[code] hay /auth/*)
  React.useEffect(() => {
    if (
      hasAutoOpenedRef.current ||
      !pwa.ready ||
      pwa.onboardingDone ||
      !isAutoOnboardingAllowedPath(pathname)
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!hasAutoOpenedRef.current) {
        hasAutoOpenedRef.current = true;
        onAutoOpenOnboarding();
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    pathname,
    pwa.ready,
    pwa.onboardingDone,
    hasAutoOpenedRef,
    onAutoOpenOnboarding,
  ]);

  const showBanner =
    pwa.ready &&
    pwa.onboardingDone &&
    !pwa.isStandalone &&
    !pwa.installDismissed &&
    activeModal === "none" &&
    isInstallBannerAllowedPath(pathname);

  if (!showBanner) {
    return null;
  }

  return <InstallAppBanner pwa={pwa} onOpenInstallGuide={onOpenInstallGuide} />;
}

export function GuideProvider({ children }: { children: React.ReactNode }) {
  const pwa = usePwaInstall();
  const [activeModal, setActiveModal] = React.useState<ActiveGuideModal>("none");
  const [modalKey, setModalKey] = React.useState(0);
  const hasAutoOpenedRef = React.useRef(false);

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
          activeModal={activeModal}
          hasAutoOpenedRef={hasAutoOpenedRef}
          onAutoOpenOnboarding={openOnboarding}
          onOpenInstallGuide={openInstallGuide}
        />
      </React.Suspense>

      <OnboardingModal
        key={modalKey}
        open={activeModal === "onboarding"}
        onClose={closeGuide}
        pwa={pwa}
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
