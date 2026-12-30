import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { isSupabaseConfigured } from "@/utils/supabase/env";

export const metadata: Metadata = {
  title: "Đăng ký tài khoản — GopChung",
};

export default function RegisterPage() {
  return (
    <AuthShell
      title="Tạo tài khoản miễn phí"
      subtitle="Đăng ký nhanh để lập quỹ gia đình và theo dõi từng lần đóng góp."
    >
      <RegisterForm supabaseConfigured={isSupabaseConfigured()} />
    </AuthShell>
  );
}
