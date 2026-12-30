import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/utils/supabase/env";

export const metadata: Metadata = {
  title: "Đăng nhập — GopChung",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  return (
    <LoginForm
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={nextPath}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Vào xem quỹ gia đình và tiền tiêu mỗi ngày của bạn."
    >
      <Suspense
        fallback={
          <div className="h-[340px] rounded-xl border border-border bg-card animate-pulse" />
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
