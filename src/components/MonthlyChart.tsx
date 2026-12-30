"use client";

import * as React from "react";
import { Sparkles, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card className={cn("rounded-2xl shadow-sm", className)}>
      <CardHeader className="pb-2 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <CardTitle className="text-base sm:text-lg font-bold flex items-center gap-2">
            <TrendingUp className="size-4 text-primary" />
            Tăng trưởng 6 tháng gần nhất
          </CardTitle>

          <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-emerald-500" />
              Đóng góp
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-teal-400" />
              Tiền lãi
            </span>
          </div>
        </div>

        {/* Thanh chi tiết tháng đang chọn (hover/chạm) */}
        <div className="min-h-[26px] flex items-center">
          {activePoint ? (
            <div className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 text-xs font-semibold text-emerald-950 tabular-nums">
              <span>
                Tháng {activePoint.monthKey.slice(5)}/
                {activePoint.monthKey.slice(0, 4)}:
              </span>
              <span className="text-emerald-700 font-bold">
                {formatVND(activePoint.total)}
              </span>
              {activePoint.interest > 0 && (
                <span className="text-teal-700 font-medium">
                  (Góp {formatVND(activePoint.contribution)} · Lãi{" "}
                  {formatVND(activePoint.interest)})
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
                    stroke="#e2e8f0"
                    strokeDasharray={ratio === 0 ? undefined : "4 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="#64748b"
                  >
                    {hasAnyData ? formatCompactAxis(val) : ratio === 0 ? "0" : ""}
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
                    rx={8}
                    fill={isSelected ? "#f1f5f9" : "#f8fafc"}
                  />

                  {point.contribution > 0 && (
                    <rect
                      x={barX}
                      y={baseY - contribHeight}
                      width={barWidth}
                      height={contribHeight}
                      rx={interestHeight > 0 ? 0 : 8}
                      fill={isSelected ? "#059669" : "#10b981"}
                      className="transition-all duration-200"
                    />
                  )}

                  {point.interest > 0 && (
                    <rect
                      x={barX}
                      y={baseY - totalHeight}
                      width={barWidth}
                      height={interestHeight}
                      rx={8}
                      fill={isSelected ? "#0d9488" : "#2dd4bf"}
                      className="transition-all duration-200"
                    />
                  )}

                  <text
                    x={centerX}
                    y={chartHeight - 8}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight={isSelected ? "700" : "600"}
                    fill={isSelected ? "#065f46" : "#475569"}
                  >
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Dự báo thông minh (1 dòng gọn) */}
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed">
          <Sparkles className="size-4 text-primary shrink-0 mt-0.5" />
          {monthsToTarget === 0 ? (
            <span className="font-semibold text-emerald-800">
              Dự báo thông minh: quỹ đã hoàn thành 100% mục tiêu. Chúc mừng cả
              nhà!
            </span>
          ) : monthsToTarget !== null && projectedMonthLabel ? (
            <span className="text-slate-700">
              <strong className="text-slate-900">Dự báo thông minh:</strong> với
              nhịp góp trung bình{" "}
              <strong className="text-primary tabular-nums">
                {formatVND(avgMonthlyPace)}/tháng
              </strong>{" "}
              (3 tháng gần nhất), cả nhà dự kiến về đích vào{" "}
              <strong className="text-slate-900">{projectedMonthLabel}</strong>{" "}
              <span className="text-muted-foreground">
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
