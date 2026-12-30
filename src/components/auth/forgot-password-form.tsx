"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { forgotPasswordSchema } from "@/lib/auth/schemas";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Email chưa hợp lệ.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        parsed.data.email,
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        }
      );

      if (error) {
        setErrorMessage(`Chưa gửi được email đặt lại mật khẩu: ${error.message}`);
        setLoading(false);
        return;
      }

      setSent(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Đã có lỗi xảy ra. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <Card className="rounded-2xl border-primary/30">
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-primary">
            <CheckCircle2 className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Đã gửi hướng dẫn đặt lại mật khẩu
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Vui lòng kiểm tra hộp thư <strong>{email}</strong> (kể cả mục Thư
              rác / Spam) và bấm vào đường dẫn để tạo mật khẩu mới.
            </p>
          </div>
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: "default" }),
              "w-full h-11 font-semibold rounded-xl"
            )}
          >
            Quay về Đăng nhập
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl">
      <CardContent className="p-5 sm:p-6 space-y-5">
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs sm:text-sm text-destructive flex items-start gap-2"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-email" className="text-xs font-semibold">
              Email đã đăng ký
            </Label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              placeholder="ban@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10"
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full h-11 font-semibold rounded-xl"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang gửi...
              </>
            ) : (
              <>
                <Mail className="size-4" />
                Gửi liên kết đặt lại mật khẩu
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-xs sm:text-sm text-muted-foreground">
          Nhớ ra mật khẩu rồi?{" "}
          <Link
            href="/login"
            className="font-semibold text-primary hover:underline underline-offset-4"
          >
            Đăng nhập
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
