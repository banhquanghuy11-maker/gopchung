"use client";

import * as React from "react";
import { ArrowRight, CalendarClock, Minus, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button, buttonVariants } from "@/components/ui/button";
import { MoneyInput } from "@/components/money-input";
import {
  calculateQuickGoal,
  formatSimpleDuration,
} from "@/lib/finance/simpleGoal";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

const TARGET_CHIPS = [
  { label: "300 tr", value: 300_000_000 },
  { label: "500 tr", value: 500_000_000 },
  { label: "1 tỷ", value: 1_000_000_000 },
  { label: "1,5 tỷ", value: 1_500_000_000 },
];

const MONTHLY_CHIPS = [
  { label: "5 tr", value: 5_000_000 },
  { label: "10 tr", value: 10_000_000 },
  { label: "15 tr", value: 15_000_000 },
  { label: "20 tr", value: 20_000_000 },
];

interface SimpleCalculatorProps {
  ctaHref: string;
  ctaLabel: string;
}

export function SimpleCalculator({
  ctaHref,
  ctaLabel,
}: SimpleCalculatorProps) {
  const [targetAmount, setTargetAmount] = React.useState(1_000_000_000);
  const [peopleCount, setPeopleCount] = React.useState(3);
  const [totalMonthly, setTotalMonthly] = React.useState(15_000_000);

  const result = React.useMemo(
    () => calculateQuickGoal(targetAmount, peopleCount, totalMonthly),
    [targetAmount, peopleCount, totalMonthly]
  );

  return (
    <Card className="shadow-md border-primary/15 overflow-hidden">
      <CardContent className="p-5 sm:p-7 space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold text-foreground">
            Tính nhanh trong 10 giây
          </h2>
          <p className="text-sm text-muted-foreground">
            Điền 3 ô bên dưới để biết cả nhà cần góp bao lâu.
          </p>
        </div>

        {/* 3 ô đơn giản */}
        <div className="space-y-5">
          {/* Ô 1: Mục tiêu */}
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
              placeholder="1.000.000.000"
              preset="goal"
              className="h-12 text-lg font-bold"
            />
            <div className="flex flex-wrap gap-2 pt-0.5">
              {TARGET_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setTargetAmount(chip.value)}
                  className={cn(
                    "h-8 rounded-full border px-3.5 text-sm font-medium transition-colors",
                    targetAmount === chip.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ô 2: Số người cùng góp */}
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
                      Number.isFinite(val) ? Math.max(1, Math.min(50, val)) : 1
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

          {/* Ô 3: Mỗi tháng cả nhà góp tổng bao nhiêu */}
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
                    "h-8 rounded-full border px-3.5 text-sm font-medium transition-colors",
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

        {/* Kết quả tức thì */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
          <div className="rounded-2xl border border-primary/25 bg-emerald-50/90 p-4 sm:p-5 space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-1.5">
              <CalendarClock className="size-4 shrink-0" />
              Thời gian đạt mục tiêu
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-950 tabular-nums leading-tight">
              {result.monthsNeeded === null
                ? "Nhập tiền góp mỗi tháng"
                : result.monthsNeeded === 0
                  ? "Đạt ngay hôm nay!"
                  : formatSimpleDuration(result.monthsNeeded)}
            </p>
            {result.monthsNeeded !== null && result.monthsNeeded > 0 && (
              <p className="text-xs text-emerald-800/80 tabular-nums">
                Tương đương {result.monthsNeeded} tháng góp đều
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-sky-200 bg-sky-50/90 p-4 sm:p-5 space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold text-sky-800 flex items-center gap-1.5">
              <Wallet className="size-4 shrink-0" />
              Mỗi người để dành mỗi ngày
            </p>
            <p className="text-2xl sm:text-3xl font-bold text-sky-950 tabular-nums leading-tight">
              {formatVND(result.perPersonDaily)}
            </p>
            <p className="text-xs text-sky-800/80 tabular-nums">
              Khoảng {formatVND(result.perPersonMonthly)} / người / tháng
            </p>
          </div>
        </div>

        {/* Nút hành động lớn */}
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
  );
}
