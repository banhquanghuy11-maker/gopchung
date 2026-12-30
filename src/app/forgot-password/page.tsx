import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Quên mật khẩu",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Quên mật khẩu?"
      subtitle="Nhập email của bạn, CoNest sẽ gửi đường dẫn để bạn tạo lại mật khẩu mới."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
