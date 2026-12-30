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
      <div className="max-w-md w-full rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center text-sm text-amber-900">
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
      <div className="max-w-md w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          <SearchX className="size-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Liên kết mời không còn hiệu lực
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Mã mời <strong className="font-mono">{code}</strong> không tồn tại
            hoặc quỹ đã được lưu trữ. Bạn hãy hỏi lại người nhà nhé.
          </p>
        </div>
        <Link
          href={authData.user ? "/dashboard" : "/"}
          className={cn(
            buttonVariants({ size: "lg" }),
            "w-full h-11 font-bold rounded-xl"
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
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <ThemeToggleButton />
            <Link
              href="/"
              className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Trang chủ
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Suspense
          fallback={
            <div className="w-full max-w-md h-[460px] rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
          }
        >
          <JoinContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
