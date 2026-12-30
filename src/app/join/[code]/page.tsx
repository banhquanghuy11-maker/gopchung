import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Home, SearchX } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { JoinGoalCard } from "@/components/join/join-goal-card";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { buttonVariants } from "@/components/ui/button";
import type { GoalPreviewRow } from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Lời mời tham gia quỹ",
  description: "Bấm tham gia quỹ mục tiêu chung của gia đình trên CoNest.",
};

async function JoinContent({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code: rawCode } = await params;
  const code = decodeURIComponent(rawCode).trim().toUpperCase();

  if (!isSupabaseConfigured()) {
    return (
      <div className="max-w-md w-full rounded-2xl border border-accent-gold/50 border-l-2 border-l-accent-gold bg-card p-6 text-center text-sm text-foreground">
        Chưa cấu hình kết nối Supabase.
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: authData }, { data: previewData }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.rpc("get_goal_preview_by_code", { p_code: code }),
  ]);

  const rows = Array.isArray(previewData) ? previewData : previewData ? [previewData] : [];
  const preview = (rows[0] as GoalPreviewRow | undefined) ?? null;

  if (!preview) {
    return (
      <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <div className="mx-auto flex size-14 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground">
          <SearchX className="size-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-foreground">
            Liên kết mời không còn hiệu lực
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Mã mời <strong className="font-mono text-foreground">{code}</strong> không tồn tại
            hoặc quỹ đã được lưu trữ. Bạn hãy hỏi lại người nhà nhé.
          </p>
        </div>
        <Link
          href={authData.user ? "/dashboard" : "/"}
          className={cn(
            buttonVariants({ size: "lg" }),
            "w-full h-11 font-semibold rounded-xl"
          )}
        >
          <Home className="size-4" />
          {authData.user ? "Về danh sách quỹ" : "Về trang chủ"}
        </Link>
      </div>
    );
  }

  return (
    <JoinGoalCard
      code={code}
      preview={{
        ...preview,
        target_amount: Number(preview.target_amount),
        member_count: Number(preview.member_count),
      }}
      isLoggedIn={Boolean(authData.user)}
    />
  );
}

export default function JoinGoalPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <ThemeToggleButton />
            <Link
              href="/"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Trang chủ
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense
          fallback={
            <div className="w-full max-w-md h-[460px] rounded-2xl bg-card border border-border animate-pulse" />
          }
        >
          <JoinContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
