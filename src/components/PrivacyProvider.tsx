"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "conest-hide-amounts";
const PRIVACY_EVENT = "conest-privacy-change";
export const MASKED_AMOUNT_TEXT = "•••.••• đ";

function readHideAmounts(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribePrivacy(onChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handler = () => onChange();
  window.addEventListener(PRIVACY_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(PRIVACY_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

interface PrivacyContextValue {
  hideAmounts: boolean;
  setHideAmounts: (hidden: boolean) => void;
  toggleHideAmounts: () => void;
}

const PrivacyContext = React.createContext<PrivacyContextValue>({
  hideAmounts: false,
  setHideAmounts: () => {},
  toggleHideAmounts: () => {},
});

export function PrivacyProvider({ children }: { children: React.ReactNode }) {
  const hideAmounts = React.useSyncExternalStore<boolean>(
    subscribePrivacy,
    readHideAmounts,
    () => false
  );

  const setHideAmounts = React.useCallback((hidden: boolean) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, hidden ? "1" : "0");
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    window.dispatchEvent(new Event(PRIVACY_EVENT));
  }, []);

  const toggleHideAmounts = React.useCallback(() => {
    setHideAmounts(!readHideAmounts());
  }, [setHideAmounts]);

  const value = React.useMemo(
    () => ({ hideAmounts, setHideAmounts, toggleHideAmounts }),
    [hideAmounts, setHideAmounts, toggleHideAmounts]
  );

  return (
    <PrivacyContext.Provider value={value}>{children}</PrivacyContext.Provider>
  );
}

export function usePrivacy(): PrivacyContextValue {
  return React.useContext(PrivacyContext);
}

export function Money({
  amount,
  prefix = "",
  suffix = "",
  className,
}: {
  amount: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const { hideAmounts } = usePrivacy();
  return (
    <span
      className={cn(
        "tabular-nums transition-[filter] duration-200",
        hideAmounts && "privacy-blur",
        className
      )}
    >
      {hideAmounts ? MASKED_AMOUNT_TEXT : `${prefix}${formatVND(amount)}${suffix}`}
    </span>
  );
}

export function PrivacyToggleButton({ className }: { className?: string }) {
  const { hideAmounts, toggleHideAmounts } = usePrivacy();

  return (
    <button
      type="button"
      onClick={toggleHideAmounts}
      title={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
      aria-label={hideAmounts ? "Hiện số tiền" : "Ẩn số tiền"}
      aria-pressed={hideAmounts}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted",
        hideAmounts && "border-accent-gold/60 bg-accent-gold/10 text-primary",
        className
      )}
    >
      {hideAmounts ? (
        <EyeOff className="size-4" />
      ) : (
        <Eye className="size-4" />
      )}
    </button>
  );
}
