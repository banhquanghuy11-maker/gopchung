import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Tạo mật khẩu mới"
      subtitle="Nhập mật khẩu mới cho tài khoản CoNest của bạn."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
