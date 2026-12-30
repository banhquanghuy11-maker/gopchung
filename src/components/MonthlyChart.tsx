"use client";

import * as React from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MASKED_AMOUNT_TEXT, usePrivacy } from "@/components/PrivacyProvider";
import type { MonthlyGrowthForecast } from "@/lib/finance/goalHelpers";
import { formatSimpleDuration } from "@/lib/finance/simpleGoal";
import { formatVND } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MonthlyChartProps {
  forecast: MonthlyGrowthForecast;
  className?: string;
}

function formatCompactAxis(value: number): string {
  if (value <= 0) return "0";
  if (value >= 1_000_000_000) {
    const ty = value / 1_000_000_000;
    return `${ty % 1 === 0 ? ty.toFixed(0) : ty.toFixed(1)}tỷ`;
  }
  if (value >= 1_000_000) {
    const tr = value / 1_000_000;
    return `${tr % 1 === 0 ? tr.toFixed(0) : tr.toFixed(1)}tr`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}k`;
  }
  return String(value);
}

export function MonthlyChart({ forecast, className }: MonthlyChartProps) {
  const { hideAmounts } = usePrivacy();
  const { months, avgMonthlyPace, monthsToTarget, projectedMonthLabel } =
    forecast;
  const maxVal = Math.max(1, ...months.map((m) => m.total));
  const hasAnyData = months.some((m) => m.total > 0);
  const [activeIndex, setActiveIndex] = React.useState<number | null>(null);

  const activePoint =
    activeIndex !== null ? months[activeIndex] ?? null : null;

  const chartWidth = 600;
  const chartHeight = 200;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;
  const slotWidth = plotWidth / Math.max(1, months.length);
  const barWidth = Math.min(48, slotWidth * 0.54);

  const gridTicks = [0, 0.5, 1];

  return (
    <Card className={cn("rounded-2xl", className)}>
      <CardHeader className="pb-2 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
            <TrendingUp className="size-4 text-primary" />
            Tăng trưởng 6 tháng gần nhất
          </CardTitle>

          <div className="flex items-center gap-3.5 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary" />
              Đóng góp
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-accent-gold" />
              Tiền lãi
            </span>
          </div>
        </div>

        {/* Thanh chi tiết tháng đang chọn (hover/chạm) */}
        <div className="min-h-[26px] flex items-center">
          {activePoint ? (
            <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg border border-border border-l-2 border-l-accent-gold bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground tabular-nums">
              <span>
                Tháng {activePoint.monthKey.slice(5)}/
                {activePoint.monthKey.slice(0, 4)}:
              </span>
              <span className="text-primary font-semibold">
                {hideAmounts ? MASKED_AMOUNT_TEXT : formatVND(activePoint.total)}
              </span>
              {activePoint.interest > 0 && (
                <span className="text-[#8A6325] dark:text-accent-gold font-medium">
                  (Góp{" "}
                  {hideAmounts
                    ? MASKED_AMOUNT_TEXT
                    : formatVND(activePoint.contribution)}{" "}
                  · Lãi{" "}
                  {hideAmounts
                    ? MASKED_AMOUNT_TEXT
                    : formatVND(activePoint.interest)}
                  )
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {hasAnyData
                ? "Di chuột hoặc chạm vào từng cột để xem chi tiết số tiền mỗi tháng."
                : "Chưa có khoản xác nhận trong 6 tháng gần nhất."}
            </p>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            role="img"
            aria-label="Biểu đồ cột tăng trưởng quỹ 6 tháng gần nhất"
            className="w-full h-auto select-none"
            onMouseLeave={() => setActiveIndex(null)}
          >
            {/* Đường lưới ngang */}
            {gridTicks.map((ratio) => {
              const y = padTop + plotHeight * (1 - ratio);
              const val = hasAnyData ? maxVal * ratio : 0;
              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={chartWidth - padRight}
                    y2={y}
                    className="stroke-border"
                    strokeDasharray={ratio === 0 ? undefined : "4 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    className="fill-muted-foreground tabular-nums"
                  >
                    {hideAmounts
                      ? ratio === 0
                        ? "0"
                        : "•••"
                      : hasAnyData
                        ? formatCompactAxis(val)
                        : ratio === 0
                          ? "0"
                          : ""}
                  </text>
                </g>
              );
            })}

            {/* Cột tăng trưởng từng tháng */}
            {months.map((point, index) => {
              const centerX = padLeft + slotWidth * index + slotWidth / 2;
              const barX = centerX - barWidth / 2;
              const baseY = padTop + plotHeight;

              const contribHeight = hasAnyData
                ? Math.max(0, (point.contribution / maxVal) * plotHeight)
                : 0;
              const interestHeight = hasAnyData
                ? Math.max(0, (point.interest / maxVal) * plotHeight)
                : 0;
              const totalHeight = contribHeight + interestHeight;
              const isSelected = activeIndex === index;

              return (
                <g
                  key={point.monthKey}
                  tabIndex={0}
                  role="button"
                  aria-label={`${point.label}: ${formatVND(point.total)}`}
                  className="cursor-pointer focus:outline-none"
                  onMouseEnter={() => setActiveIndex(index)}
                  onFocus={() => setActiveIndex(index)}
                  onClick={() =>
                    setActiveIndex((prev) => (prev === index ? null : index))
                  }
                >
                  {/* Vùng bắt hover/chạm rộng hơn */}
                  <rect
                    x={padLeft + slotWidth * index}
                    y={padTop}
                    width={slotWidth}
                    height={plotHeight + padBottom}
                    fill="transparent"
                  />

                  {/* Cột nền mờ nhẹ khi tháng = 0 */}
                  <rect
                    x={barX}
                    y={padTop}
                    width={barWidth}
                    height={plotHeight}
                    rx={6}
                    className={cn(
                      isSelected ? "fill-muted" : "fill-muted/65"
                    )}
                  />

                  {point.contribution > 0 && (
                    <rect
                      x={barX}
                      y={baseY - contribHeight}
                      width={barWidth}
                      height={contribHeight}
                      rx={interestHeight > 0 ? 0 : 6}
                      className={cn(
                        "fill-primary transition-opacity duration-200",
                        isSelected ? "opacity-100" : "opacity-88"
                      )}
                    />
                  )}

                  {point.interest > 0 && (
                    <rect
                      x={barX}
                      y={baseY - totalHeight}
                      width={barWidth}
                      height={interestHeight}
                      rx={6}
                      className={cn(
                        "fill-accent-gold transition-opacity duration-200",
                        isSelected ? "opacity-100" : "opacity-90"
                      )}
                    />
                  )}

                  <text
                    x={centerX}
                    y={chartHeight - 8}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight={isSelected ? "600" : "500"}
                    className={cn(
                      isSelected ? "fill-primary" : "fill-muted-foreground"
                    )}
                  >
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Dự báo thông minh (dải biên tập mỏng) */}
        <div className="rounded-xl border border-border border-l-2 border-l-accent-gold bg-muted/40 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed">
          <Sparkles className="size-4 text-accent-gold shrink-0 mt-0.5" />
          {monthsToTarget === 0 ? (
            <span className="font-semibold text-primary">
              Dự báo thông minh: quỹ đã hoàn thành 100% mục tiêu. Chúc mừng cả
              nhà!
            </span>
          ) : monthsToTarget !== null && projectedMonthLabel ? (
            <span className="text-muted-foreground">
              <strong className="text-foreground font-semibold">
                Dự báo thông minh:
              </strong>{" "}
              với nhịp góp trung bình{" "}
              <strong className="text-primary font-semibold tabular-nums">
                {hideAmounts
                  ? MASKED_AMOUNT_TEXT
                  : `${formatVND(avgMonthlyPace)}/tháng`}
              </strong>{" "}
              (3 tháng gần nhất), cả nhà dự kiến về đích vào{" "}
              <strong className="text-foreground font-semibold">
                {projectedMonthLabel}
              </strong>{" "}
              <span>
                (~{formatSimpleDuration(monthsToTarget)})
              </span>
              .
            </span>
          ) : (
            <span className="text-muted-foreground">
              Khi có khoản đóng góp được xác nhận, CoNest sẽ tự động dự báo
              tháng về đích dựa trên tốc độ thực tế của cả nhà.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
