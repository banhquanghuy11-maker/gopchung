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
    <div className="space-y-10 sm:space-y-12">
      {/* Dải 4 thẻ ước mơ ảnh tràn viền */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
            Chọn ước mơ của gia đình bạn
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Chạm vào một mục tiêu để điền nhanh bảng tính bên dưới.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {DREAM_PRESETS.map((dream) => {
            const active = selectedDream === dream.id;
            return (
              <button
                key={dream.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSelectDream(dream.id)}
                className={cn(
                  "group relative aspect-[4/3] sm:aspect-[5/4] w-full overflow-hidden rounded-2xl text-left bg-muted transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                    : "ring-1 ring-border hover:ring-foreground/25"
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dream.coverImage}
                  alt={dream.label}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111110]/85 via-[#111110]/28 to-transparent"
                />
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 flex size-6 items-center justify-center rounded-full bg-accent-gold text-[#111110]"
                  >
                    <Check className="size-3.5 stroke-[2.5]" />
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4 space-y-0.5">
                  <p className="font-display text-sm sm:text-base font-semibold text-[#FAF8F4] leading-snug line-clamp-2">
                    {dream.label}
                  </p>
                  <p className="text-[11px] sm:text-xs font-medium text-[#FAF8F4]/80 tabular-nums">
                    Gợi ý {formatCompactVND(dream.suggestedAmount)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bảng tính dự kiến dạng tờ bảng cân đối biên tập */}
      <Card className="rounded-2xl border border-border bg-card overflow-hidden p-0 gap-0 max-w-4xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-border">
          <CardContent className="lg:col-span-7 p-5 sm:p-8 space-y-6">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-gold">
                Ước tính nhanh 10 giây
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-foreground">
                Lập kế hoạch tích lũy cùng cả nhà
              </h2>
              <p className="text-sm text-muted-foreground">
                Điều chỉnh 3 thông số để xem lộ trình dự kiến theo tháng.
              </p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="quick-target"
                  className="text-sm font-semibold text-foreground"
                >
                  1. Mục tiêu cần gom (VNĐ)
                </Label>
                <MoneyInput
                  id="quick-target"
                  value={targetAmount}
                  onChange={setTargetAmount}
                  placeholder="1.100.000.000"
                  preset="goal"
                  className="h-12 text-lg font-semibold"
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="quick-people"
                  className="text-sm font-semibold text-foreground"
                >
                  2. Số người cùng góp
                </Label>
                <div className="flex items-center gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label="Giảm 1 người"
                    onClick={() => setPeopleCount((c) => Math.max(1, c - 1))}
                    className="size-11 rounded-xl"
                  >
                    <Minus className="size-4" />
                  </Button>
                  <div className="flex-1 h-11 rounded-xl border border-border bg-background flex items-center justify-center text-base font-semibold tabular-nums">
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
                      className="w-14 text-center bg-transparent outline-none tabular-nums"
                    />
                    <span className="text-sm font-normal text-muted-foreground">
                      người
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-lg"
                    aria-label="Tăng 1 người"
                    onClick={() => setPeopleCount((c) => Math.min(50, c + 1))}
                    className="size-11 rounded-xl"
                  >
                    <Plus className="size-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="quick-monthly"
                  className="text-sm font-semibold text-foreground"
                >
                  3. Mỗi tháng cả nhà góp tổng bao nhiêu?
                </Label>
                <MoneyInput
                  id="quick-monthly"
                  value={totalMonthly}
                  onChange={setTotalMonthly}
                  placeholder="15.000.000"
                  preset="fund"
                  className="h-12 text-lg font-semibold"
                />
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {MONTHLY_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => setTotalMonthly(chip.value)}
                      className={cn(
                        "h-9 sm:h-8 rounded-lg border px-3.5 text-xs sm:text-sm font-medium transition-colors tabular-nums",
                        totalMonthly === chip.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>

          {/* Cột phải: Tờ tóm tắt cân đối kế hoạch */}
          <div className="lg:col-span-5 bg-muted/45 p-5 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Dự kiến lộ trình
                </span>
                <span className="h-1.5 w-1.5 rounded-full bg-accent-gold" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-primary shrink-0" />
                  Thời gian đạt mục tiêu
                </p>
                <p className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-primary tabular-nums leading-[1.15]">
                  {result.monthsNeeded === null
                    ? "Nhập mức góp"
                    : result.monthsNeeded === 0
                      ? "Đạt ngay hôm nay"
                      : formatSimpleDuration(result.monthsNeeded)}
                </p>
                {result.monthsNeeded !== null && result.monthsNeeded > 0 && (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Tương đương{" "}
                    <span className="font-semibold text-foreground">
                      {result.monthsNeeded} tháng
                    </span>{" "}
                    góp đều đặn
                  </p>
                )}
              </div>

              <div className="border-t border-border pt-5 space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Wallet className="size-3.5 text-accent-gold shrink-0" />
                  Mỗi người để dành mỗi ngày
                </p>
                <p className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground tabular-nums leading-tight">
                  {formatVND(result.perPersonDaily)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Khoảng{" "}
                  <span className="font-semibold text-foreground">
                    {formatVND(result.perPersonMonthly)}
                  </span>{" "}
                  / người / tháng
                </p>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-border">
              <Link
                href={ctaHref}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "w-full h-12 text-sm sm:text-base font-semibold rounded-xl"
                )}
              >
                {ctaLabel}
                <ArrowRight className="size-4" />
              </Link>
              <p className="text-[11px] text-center text-muted-foreground">
                Miễn phí tạo quỹ · Không giữ tiền hộ
              </p>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
