"use client";

import * as React from "react";
import { Input } from "@/components/ui/input";
import { formatCompactVND, formatNumberVN, parseVNDInput } from "@/lib/format";
import { cn } from "@/lib/utils";

export type MoneyInputPreset = "fund" | "expense" | "goal" | "none";

const PRESET_QUICK_ADD: Record<
  Exclude<MoneyInputPreset, "none">,
  Array<{ label: string; amount: number }>
> = {
  fund: [
    { label: "+500k", amount: 500_000 },
    { label: "+1tr", amount: 1_000_000 },
    { label: "+2tr", amount: 2_000_000 },
    { label: "+5tr", amount: 5_000_000 },
  ],
  expense: [
    { label: "+30k", amount: 30_000 },
    { label: "+50k", amount: 50_000 },
    { label: "+100k", amount: 100_000 },
  ],
  goal: [
    { label: "+100tr", amount: 100_000_000 },
    { label: "+500tr", amount: 500_000_000 },
    { label: "+1tỷ", amount: 1_000_000_000 },
  ],
};

interface MoneyInputProps {
  id?: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  className?: string;
  preset?: MoneyInputPreset;
  quickAddOptions?: Array<{ label: string; amount: number }>;
  showCompactHint?: boolean;
  allowClear?: boolean;
  "aria-label"?: string;
}

/**
 * Ô nhập tiền VNĐ dùng chung:
 * - Tự động ngăn cách hàng nghìn bằng dấu chấm (VD: 3.500.000)
 * - Bàn phím số trên điện thoại (inputMode="numeric")
 * - Nút bấm cộng nhanh bên dưới (+500k, +1tr, +2tr, +5tr hoặc +30k, +50k, +100k)
 */
export function MoneyInput({
  id,
  value,
  onChange,
  placeholder = "0",
  className,
  preset = "none",
  quickAddOptions,
  showCompactHint = true,
  allowClear = true,
  "aria-label": ariaLabel,
}: MoneyInputProps) {
  const displayValue = value > 0 ? formatNumberVN(value) : "";

  const buttons =
    quickAddOptions ??
    (preset !== "none" ? PRESET_QUICK_ADD[preset] : undefined);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseVNDInput(event.target.value);
    onChange(parsed);
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={cn(
            "h-11 pr-9 tabular-nums font-bold text-base bg-background",
            className
          )}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs font-bold text-muted-foreground">
          ₫
        </span>
      </div>

      {(showCompactHint && value >= 1_000_000) || (buttons && buttons.length > 0) ? (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {buttons && buttons.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {buttons.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onChange(value + item.amount)}
                  className="h-7 rounded-full border border-border bg-muted/50 px-2.5 text-xs font-semibold text-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/35 active:scale-95 transition-all tabular-nums"
                >
                  {item.label}
                </button>
              ))}
              {allowClear && value > 0 && (
                <button
                  type="button"
                  onClick={() => onChange(0)}
                  className="h-7 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                >
                  Xóa
                </button>
              )}
            </div>
          ) : (
            <span />
          )}

          {showCompactHint && value >= 1_000_000 && (
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              ≈ {formatCompactVND(value)} đồng
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
