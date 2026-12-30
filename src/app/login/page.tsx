import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { isSupabaseConfigured } from "@/utils/supabase/env";

export const metadata: Metadata = {
  title: "Đăng nhập",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  const authError = typeof params.error === "string" ? params.error : undefined;
  return (
    <LoginForm
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={nextPath}
      authError={authError}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  return (
    <AuthShell
      title="Đăng nhập"
      subtitle="Vào xem quỹ gia đình và tiền tiêu mỗi ngày của bạn."
    >
      <Suspense
        fallback={
          <div className="h-[380px] rounded-2xl border border-border bg-card animate-pulse" />
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
