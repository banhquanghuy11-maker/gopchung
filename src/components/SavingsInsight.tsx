"use client";

import * as React from "react";
import {
  CalendarClock,
  Flame,
  HeartHandshake,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { usePrivacy } from "@/components/PrivacyProvider";
import {
  REMINDER_TONE_STORAGE_KEY,
  getMotivationInsight,
  type InsightContext,
  type InsightIconKind,
  type ReminderTone,
} from "@/lib/motivation";
import { cn } from "@/lib/utils";

const TONE_SYNC_EVENT = "conest-reminder-tone-change";

export function readReminderTone(): ReminderTone {
  if (typeof window === "undefined") {
    return "warm";
  }
  try {
    const saved = window.localStorage.getItem(REMINDER_TONE_STORAGE_KEY);
    if (saved === "warm" || saved === "practical" || saved === "off") {
      return saved;
    }
  } catch {
    // Mặc định giọng điệu ấm áp
  }
  return "warm";
}

export function saveReminderTone(tone: ReminderTone): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(REMINDER_TONE_STORAGE_KEY, tone);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
  window.dispatchEvent(new Event(TONE_SYNC_EVENT));
}

function subscribeTone(onChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handler = () => onChange();
  window.addEventListener(TONE_SYNC_EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(TONE_SYNC_EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}

export function useReminderTone(): ReminderTone {
  return React.useSyncExternalStore<ReminderTone>(
    subscribeTone,
    readReminderTone,
    () => "warm"
  );
}

function InsightIcon({ kind }: { kind: InsightIconKind }) {
  switch (kind) {
    case "calendar":
      return <CalendarClock className="size-4 text-primary shrink-0" />;
    case "heart":
      return <HeartHandshake className="size-4 text-primary shrink-0" />;
    case "lightbulb":
      return <Lightbulb className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />;
    default:
      return <Sparkles className="size-4 text-primary shrink-0" />;
  }
}

interface SavingsInsightProps {
  context: InsightContext;
  seed?: string;
  goalName?: string;
  category?: string | null;
  progressPercent?: number;
  remainingAmount?: number;
  reminderDay?: number | null;
  hasContributedThisMonth?: boolean;
  budgetStatus?: "SAFE" | "WARNING" | "OVER_BUDGET";
  dailySafeLimit?: number;
  hasBudgetSetup?: boolean;
  streak?: number;
  className?: string;
}

export function SavingsInsight({
  context,
  seed,
  goalName,
  category,
  progressPercent,
  remainingAmount,
  reminderDay,
  hasContributedThisMonth,
  budgetStatus,
  dailySafeLimit,
  hasBudgetSetup,
  streak = 0,
  className,
}: SavingsInsightProps) {
  const tone = useReminderTone();
  const { hideAmounts } = usePrivacy();
  const [variantOffset, setVariantOffset] = React.useState(0);

  const insight = React.useMemo(
    () =>
      getMotivationInsight({
        context,
        tone,
        seed,
        variantOffset,
        hideAmounts,
        goalName,
        category,
        progressPercent,
        remainingAmount,
        reminderDay,
        hasContributedThisMonth,
        budgetStatus,
        dailySafeLimit,
        hasBudgetSetup,
      }),
    [
      context,
      tone,
      seed,
      variantOffset,
      hideAmounts,
      goalName,
      category,
      progressPercent,
      remainingAmount,
      reminderDay,
      hasContributedThisMonth,
      budgetStatus,
      dailySafeLimit,
      hasBudgetSetup,
    ]
  );

  if (!insight || tone === "off") {
    return null;
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-emerald-200/70 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2.5",
        className
      )}
    >
      <InsightIcon kind={insight.icon} />

      <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-xs sm:text-sm font-medium text-emerald-950 dark:text-emerald-100 leading-snug line-clamp-2">
          {insight.text}
        </p>

        {streak >= 2 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300/80 dark:border-amber-800/70 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:text-amber-200 shrink-0">
            <Flame className="size-3" />
            Nhịp đều {streak} tháng
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => setVariantOffset((v) => v + 1)}
        title="Đổi câu khác"
        aria-label="Đổi câu động lực khác"
        className="flex size-7 shrink-0 items-center justify-center rounded-full text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/50 transition-colors active:rotate-180"
      >
        <RefreshCw className="size-3.5" />
      </button>
    </div>
  );
}
