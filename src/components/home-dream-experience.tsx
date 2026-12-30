"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Check, Minus, Plus, Wallet } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button, buttonVariants } from "@/components/ui/button";
import { MoneyInput } from "@/components/money-input";
import { DREAM_PRESETS, type DreamCategory } from "@/lib/dreams";
import {
  calculateQuickGoal,
  formatSimpleDuration,
} from "@/lib/finance/simpleGoal";
import { formatCompactVND, formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

const MONTHLY_CHIPS = [
  { label: "5 tr", value: 5_000_000 },
  { label: "10 tr", value: 10_000_000 },
  { label: "15 tr", value: 15_000_000 },
  { label: "25 tr", value: 25_000_000 },
];

interface HomeDreamExperienceProps {
  ctaHref: string;
  ctaLabel: string;
}

export function HomeDreamExperience({
  ctaHref,
  ctaLabel,
}: HomeDreamExperienceProps) {
  const [selectedDream, setSelectedDream] = React.useState<DreamCategory>("house");
  const [targetAmount, setTargetAmount] = React.useState(1_100_000_000);
  const [peopleCount, setPeopleCount] = React.useState(3);
  const [totalMonthly, setTotalMonthly] = React.useState(15_000_000);

  const handleSelectDream = (dreamId: DreamCategory) => {
    const preset = DREAM_PRESETS.find((d) => d.id === dreamId);
    if (!preset) {
      return;
    }
    setSelectedDream(preset.id);
    setTargetAmount(preset.suggestedAmount);
    setPeopleCount(preset.suggestedPeople);
    setTotalMonthly(preset.suggestedMonthly);
  };

  const result = React.useMemo(
    () => calculateQuickGoal(targetAmount, peopleCount, totalMonthly),
    [targetAmount, peopleCount, totalMonthly]
  );

  return (
    <div className="space-y-8">
      {/* Dải 4 thẻ ước mơ có ảnh bìa */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
            Chọn ước mơ của gia đình bạn
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Chạm vào một mục tiêu để điền nhanh số tiền mẫu bên dưới.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {DREAM_PRESETS.map((dream) => {
            const active = selectedDream === dream.id;
            return (
              <button
                key={dream.id}
                type="button"
                onClick={() => handleSelectDream(dream.id)}
                className={cn(
                  "group relative overflow-hidden rounded-2xl border-2 text-left bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary ring-4 ring-primary/15"
                    : "border-transparent"
                )}
              >
                <div className="relative aspect-[16/10] sm:aspect-video w-full overflow-hidden bg-gradient-to-br from-slate-200 to-slate-300">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={dream.coverImage}
                    alt={dream.label}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  {active && (
                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                      <Check className="size-3.5" />
                    </span>
                  )}
                  <span className="absolute bottom-1.5 left-2 sm:bottom-2 sm:left-3 rounded-full bg-black/50 backdrop-blur-xs px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-white tabular-nums">
                    Gợi ý {formatCompactVND(dream.suggestedAmount)}
                  </span>
                </div>
                <div className="p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1">
                  <p className="font-bold text-xs sm:text-sm text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {dream.label}
                  </p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {dream.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Công cụ tính nhanh 10 giây */}
      <Card className="rounded-2xl shadow-md border-border/80 bg-card overflow-hidden max-w-3xl mx-auto">
        <CardContent className="p-5 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              Tính nhanh trong 10 giây
            </h2>
            <p className="text-sm text-muted-foreground">
              Điều chỉnh 3 ô bên dưới để biết cả nhà cần góp bao lâu.
            </p>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label
                htmlFor="quick-target"
                className="text-sm sm:text-base font-semibold text-foreground"
              >
                1. Mục tiêu cần gom (VNĐ)
              </Label>
              <MoneyInput
                id="quick-target"
                value={targetAmount}
                onChange={setTargetAmount}
                placeholder="1.100.000.000"
                preset="goal"
                className="h-12 text-lg font-bold"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-people"
                className="text-sm sm:text-base font-semibold text-foreground"
              >
                2. Số người cùng góp
              </Label>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  aria-label="Giảm 1 người"
                  onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
                  className="size-12 rounded-xl"
                >
                  <Minus className="size-5" />
                </Button>
                <div className="flex-1 h-12 rounded-xl border border-input bg-background flex items-center justify-center text-lg font-bold tabular-nums">
                  <input
                    id="quick-people"
                    type="number"
                    min={1}
                    max={50}
                    value={peopleCount}
                    onChange={(e) => {
                      const val = Number.parseInt(e.target.value, 10);
                      setPeopleCount(
                        Number.isFinite(val)
                          ? Math.max(1, Math.min(50, val))
                          : 1
                      );
                    }}
                    className="w-16 text-center bg-transparent outline-none tabular-nums"
                  />
                  <span className="text-sm font-medium text-muted-foreground">
                    người
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-lg"
                  aria-label="Tăng 1 người"
                  onClick={() => setPeopleCount((c) => Math.min(50, c + 1))}
                  className="size-12 rounded-xl"
                >
                  <Plus className="size-5" />
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="quick-monthly"
                className="text-sm sm:text-base font-semibold text-foreground"
              >
                3. Mỗi tháng cả nhà góp tổng bao nhiêu?
              </Label>
              <MoneyInput
                id="quick-monthly"
                value={totalMonthly}
                onChange={setTotalMonthly}
                placeholder="15.000.000"
                preset="fund"
                className="h-12 text-lg font-bold"
              />
              <div className="flex flex-wrap gap-2 pt-0.5">
                {MONTHLY_CHIPS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setTotalMonthly(chip.value)}
                    className={cn(
                      "h-10 sm:h-8 rounded-full border px-4 sm:px-3.5 text-sm font-medium transition-colors",
                      totalMonthly === chip.value
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-muted/40 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            <div className="rounded-2xl border border-primary/25 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/50 p-4 sm:p-5 space-y-1.5">
              <p className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <CalendarClock className="size-4 shrink-0" />
                Thời gian đạt mục tiêu
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-emerald-950 dark:text-emerald-100 tabular-nums leading-tight">
                {result.monthsNeeded === null
                  ? "Nhập tiền góp mỗi tháng"
                  : result.monthsNeeded === 0
                    ? "Đạt ngay hôm nay!"
                    : formatSimpleDuration(result.monthsNeeded)}
              </p>
              {result.monthsNeeded !== null && result.monthsNeeded > 0 && (
                <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 tabular-nums">
                  Tương đương {result.monthsNeeded} tháng góp đều
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-sky-200 dark:border-sky-800/80 bg-sky-50/90 dark:bg-sky-950/50 p-4 sm:p-5 space-y-1.5">
              <p className="text-xs sm:text-sm font-semibold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                <Wallet className="size-4 shrink-0" />
                Mỗi người để dành mỗi ngày
              </p>
              <p className="text-2xl sm:text-3xl font-bold text-sky-950 dark:text-sky-100 tabular-nums leading-tight">
                {formatVND(result.perPersonDaily)}
              </p>
              <p className="text-xs text-sky-800/80 dark:text-sky-300/80 tabular-nums">
                Khoảng {formatVND(result.perPersonMonthly)} / người / tháng
              </p>
            </div>
          </div>

          <Link
            href={ctaHref}
            className={cn(
              buttonVariants({ size: "lg" }),
              "w-full h-13 text-base font-bold rounded-xl shadow-md shadow-primary/25"
            )}
          >
            {ctaLabel}
            <ArrowRight className="size-5" />
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
