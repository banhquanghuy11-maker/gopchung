"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, LogIn, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
    <Card className="w-full max-w-md overflow-hidden rounded-3xl shadow-xl border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900">
      <GoalCoverBanner
        coverImage={preview.cover_image}
        category={preview.category}
        alt={preview.name}
        className="aspect-[16/10]"
      >
        <div className="absolute top-3 left-3">
          <Badge className="bg-white/90 text-slate-900 backdrop-blur-xs font-semibold border-0 shadow-sm">
            {dream.shortLabel}
          </Badge>
        </div>
        <div className="absolute bottom-3 left-4 right-4 text-white space-y-1">
          <p className="text-xs font-medium text-white/90">
            Lời mời tham gia quỹ gia đình
          </p>
          <h1 className="text-2xl font-bold leading-tight drop-shadow-sm">
            {preview.name}
          </h1>
        </div>
      </GoalCoverBanner>

      <CardContent className="p-6 space-y-5">
        {preview.description && (
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {preview.description}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/80 p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              Mục tiêu quỹ
            </p>
            <p className="text-base sm:text-lg font-bold text-emerald-950 dark:text-emerald-100 tabular-nums">
              {formatVND(Number(preview.target_amount))}
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-0.5">
            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1">
              <Users className="size-3.5" />
              Đang cùng góp
            </p>
            <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">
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
            className="w-full h-13 text-base font-bold rounded-xl shadow-md shadow-primary/25"
          >
            {joining ? (
              <>
                <Loader2 className="size-5 animate-spin" />
                Đang vào quỹ...
              </>
            ) : (
              <>
                Tham gia quỹ ngay
                <ArrowRight className="size-5" />
              </>
            )}
          </Button>
        ) : (
          <div className="space-y-2.5">
            <Link
              href={`/login?next=${encodeURIComponent(joinPath)}`}
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full h-12 text-base font-bold rounded-xl shadow-sm"
              )}
            >
              <LogIn className="size-4" />
              Đăng nhập để vào quỹ
            </Link>
            <Link
              href={`/register?next=${encodeURIComponent(joinPath)}`}
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full h-12 text-base font-bold rounded-xl bg-white dark:bg-slate-800"
              )}
            >
              <UserPlus className="size-4" />
              Tạo tài khoản mới
            </Link>
          </div>
        )}

        <p className="text-center text-xs text-slate-500 leading-relaxed">
          CoNest không giữ tiền hộ — mọi khoản đóng góp chuyển thẳng vào tài
          khoản ngân hàng của gia đình.
        </p>
      </CardContent>
    </Card>
  );
}
