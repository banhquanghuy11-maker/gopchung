"use client";

import { MessageCircleHeart } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { saveReminderTone, useReminderTone } from "@/components/SavingsInsight";
import type { ReminderTone } from "@/lib/motivation";
import { cn } from "@/lib/utils";

const TONE_OPTIONS: Array<{
  value: ReminderTone;
  label: string;
  description: string;
}> = [
  {
    value: "warm",
    label: "Ấm áp gia đình",
    description: "Nhẹ nhàng, gần gũi và khích lệ tinh thần.",
  },
  {
    value: "practical",
    label: "Thực tế & Ngắn gọn",
    description: "Tập trung vào nhịp góp, tiến độ và mẹo gọn.",
  },
  {
    value: "off",
    label: "Tắt lời nhắc",
    description: "Ẩn các dải lời nhắc động lực trên ứng dụng.",
  },
];

export function ReminderToneCard() {
  const tone = useReminderTone();

  return (
    <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <MessageCircleHeart className="size-5 text-primary" />
          Lời nhắc &amp; Động lực tiết kiệm
        </CardTitle>
        <CardDescription>
          Chọn giọng điệu hiển thị phù hợp với bạn trên Trang chủ, Quỹ và Chi
          tiêu ngày.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {TONE_OPTIONS.map((opt) => {
            const active = tone === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => saveReminderTone(opt.value)}
                className={cn(
                  "rounded-xl border p-3 text-left transition-colors space-y-1",
                  active
                    ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                    : "border-border bg-background/60 hover:bg-muted/60"
                )}
              >
                <p
                  className={cn(
                    "text-sm font-bold",
                    active ? "text-primary" : "text-foreground"
                  )}
                >
                  {opt.label}
                </p>
                <p className="text-xs text-muted-foreground leading-snug">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
