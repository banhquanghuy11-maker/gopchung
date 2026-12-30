"use client";

import * as React from "react";
import { MASKED_AMOUNT_TEXT, usePrivacy } from "@/components/PrivacyProvider";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

interface AnimatedMoneyProps {
  amount: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedMoney({
  amount,
  durationMs = 600,
  prefix = "",
  suffix = "",
  className,
}: AnimatedMoneyProps) {
  const { hideAmounts } = usePrivacy();
  const safeTarget = Math.round(Number(amount) || 0);
  const [displayValue, setDisplayValue] = React.useState(safeTarget);
  const prevTargetRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (hideAmounts) {
      return;
    }

    const prefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;

    if (prefersReduced || durationMs <= 0) {
      rafId = window.requestAnimationFrame(() => {
        prevTargetRef.current = safeTarget;
        setDisplayValue(safeTarget);
      });
      return () => window.cancelAnimationFrame(rafId);
    }

    const startVal = prevTargetRef.current;
    const delta = safeTarget - startVal;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + delta * eased);
      setDisplayValue(current);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevTargetRef.current = safeTarget;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [safeTarget, durationMs, hideAmounts]);

  return (
    <span
      className={cn(
        "tabular-nums transition-[filter] duration-200",
        hideAmounts && "privacy-blur",
        className
      )}
    >
      {hideAmounts
        ? MASKED_AMOUNT_TEXT
        : `${prefix}${formatVND(displayValue)}${suffix}`}
    </span>
  );
}
