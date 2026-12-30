import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { isSupabaseConfigured } from "@/utils/supabase/env";

export const metadata: Metadata = {
  title: "Đăng ký tài khoản",
};

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  return (
    <RegisterForm
      supabaseConfigured={isSupabaseConfigured()}
      nextPath={nextPath}
    />
  );
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <AuthShell
      title="Tạo tài khoản miễn phí"
      subtitle="Đăng ký nhanh để lập quỹ gia đình và theo dõi từng lần đóng góp."
    >
      <Suspense
        fallback={
          <div className="h-[420px] rounded-2xl border border-border bg-card animate-pulse" />
        }
      >
        <RegisterContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
