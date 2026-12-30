"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, LogIn, UserPlus, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GoalCoverBanner } from "@/components/goals/goal-cover-banner";
import { useToast } from "@/components/toast-provider";
import { joinGoalByCodeAction } from "@/app/goals/actions";
import { getDreamByCategory } from "@/lib/dreams";
import { formatVND } from "@/lib/format";
import type { GoalPreviewRow } from "@/types/database";
import { cn } from "@/lib/utils";

interface JoinGoalCardProps {
  code: string;
  preview: GoalPreviewRow;
  isLoggedIn: boolean;
}

export function JoinGoalCard({
  code,
  preview,
  isLoggedIn,
}: JoinGoalCardProps) {
  const router = useRouter();
  const toast = useToast();
  const [joining, setJoining] = React.useState(false);

  const dream = getDreamByCategory(preview.category);
  const joinPath = `/join/${encodeURIComponent(code)}`;

  const handleJoin = async () => {
    setJoining(true);
    const result = await joinGoalByCodeAction({ code });
    setJoining(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không thể tham gia quỹ lúc này.");
      return;
    }

    toast.success(`Chào mừng bạn đến với quỹ "${preview.name}"!`);
    router.push(`/goals/${result.data?.goalId ?? preview.id}`);
    router.refresh();
  };

  return (
    <Card className="w-full max-w-md overflow-hidden rounded-2xl p-0 gap-0 border border-border bg-card">
      <GoalCoverBanner
        coverImage={preview.cover_image}
        category={preview.category}
        alt={preview.name}
        className="aspect-[16/10]"
      >
        <div className="absolute top-3 left-3">
          <span className="inline-flex items-center rounded-md border border-white/15 bg-[#111110]/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F4] backdrop-blur-xs">
            {dream.shortLabel}
          </span>
        </div>
        <div className="absolute bottom-3.5 left-4 right-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4A962]">
            Lời mời tham gia quỹ gia đình
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF8F4] leading-tight">
            {preview.name}
          </h1>
        </div>
      </GoalCoverBanner>

      <CardContent className="p-6 space-y-5">
        {preview.description && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {preview.description}
          </p>
        )}

        <div className="grid grid-cols-2 divide-x divide-border rounded-xl border border-border bg-muted/40 py-3.5">
          <div className="px-4 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Mục tiêu quỹ
            </p>
            <p className="font-display text-base sm:text-lg font-semibold text-primary tabular-nums">
              {formatVND(Number(preview.target_amount))}
            </p>
          </div>
          <div className="px-4 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground flex items-center gap-1">
              <Users className="size-3 text-accent-gold" />
              Đang cùng góp
            </p>
            <p className="font-display text-base sm:text-lg font-semibold text-foreground tabular-nums">
              {Number(preview.member_count)} thành viên
            </p>
          </div>
        </div>

        {isLoggedIn ? (
          <Button
            type="button"
            size="lg"
            disabled={joining}
            onClick={handleJoin}
            className="w-full h-12 text-sm sm:text-base font-semibold rounded-xl"
          >
            {joining ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang vào quỹ...
              </>
            ) : (
              <>
                Tham gia quỹ ngay
                <ArrowRight className="size-4" />
              </>
            )}
          </Button>
        ) : (
          <div className="space-y-2.5">
            <Link
              href={`/login?next=${encodeURIComponent(joinPath)}`}
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full h-11 text-sm sm:text-base font-semibold rounded-xl"
              )}
            >
              <LogIn className="size-4" />
              Đăng nhập để vào quỹ
            </Link>
            <Link
              href={`/register?next=${encodeURIComponent(joinPath)}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full h-11 text-sm sm:text-base font-medium rounded-xl bg-card"
              )}
            >
              <UserPlus className="size-4" />
              Tạo tài khoản mới
            </Link>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground leading-relaxed">
          CoNest không giữ tiền hộ — mọi khoản đóng góp chuyển thẳng vào tài
          khoản ngân hàng của gia đình.
        </p>
      </CardContent>
    </Card>
  );
}
