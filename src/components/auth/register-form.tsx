"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  UserPlus,
} from "lucide-react";
import { signUpAction, type AuthActionState } from "@/app/auth/actions";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface RegisterFormProps {
  supabaseConfigured: boolean;
  nextPath?: string;
}

export function RegisterForm({
  supabaseConfigured,
  nextPath,
}: RegisterFormProps) {
  const [state, formAction, isPending] = React.useActionState(
    signUpAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = React.useState(false);

  const loginHref = nextPath
    ? `/login?next=${encodeURIComponent(nextPath)}`
    : "/login";

  if (state.status === "success") {
    return (
      <Card className="rounded-2xl border-primary/30">
        <CardContent className="p-6 text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-primary">
            <CheckCircle2 className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Kiểm tra hộp thư của bạn
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {state.message}
            </p>
          </div>
          <Link
            href={loginHref}
            className={cn(
              buttonVariants({ variant: "default" }),
              "w-full h-11 font-semibold rounded-xl"
            )}
          >
            Đi đến trang Đăng nhập
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="rounded-2xl">
      <CardContent className="p-5 sm:p-6 space-y-5">
        {!supabaseConfigured && (
          <div className="rounded-xl border border-accent-gold/50 border-l-2 border-l-accent-gold bg-accent-gold/[0.08] p-3.5 text-xs text-foreground space-y-1 leading-relaxed">
            <p className="font-semibold flex items-center gap-1.5">
              <AlertCircle className="size-4 text-accent-gold shrink-0" />
              Chưa kết nối Supabase
            </p>
            <p>
              Hãy sao chép <code className="font-mono font-semibold">.env.local.example</code>{" "}
              thành <code className="font-mono font-semibold">.env.local</code> rồi điền{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để kích hoạt đăng ký.
            </p>
          </div>
        )}

        {state.status === "error" && state.message && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs sm:text-sm text-destructive flex items-start gap-2"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>{state.message}</span>
          </div>
        )}

        <GoogleAuthButton
          nextPath={nextPath}
          disabled={!supabaseConfigured}
        />

        <div className="relative flex items-center gap-3 text-xs text-muted-foreground">
          <Separator className="flex-1" />
          <span>hoặc bằng email</span>
          <Separator className="flex-1" />
        </div>

        <form action={formAction} className="space-y-4">
          {nextPath && <input type="hidden" name="next" value={nextPath} />}

          <div className="space-y-1.5">
            <Label htmlFor="reg-name" className="text-xs font-semibold">
              Tên hiển thị
            </Label>
            <Input
              id="reg-name"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              placeholder="Ví dụ: Minh Anh"
              className="h-10"
              aria-invalid={Boolean(state.fieldErrors?.fullName)}
            />
            {state.fieldErrors?.fullName && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.fullName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-email" className="text-xs font-semibold">
              Email
            </Label>
            <Input
              id="reg-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="ban@example.com"
              className="h-10"
              aria-invalid={Boolean(state.fieldErrors?.email)}
            />
            {state.fieldErrors?.email && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-password" className="text-xs font-semibold">
              Mật khẩu
            </Label>
            <div className="relative">
              <Input
                id="reg-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Tối thiểu 6 ký tự"
                className="h-10 pr-10"
                aria-invalid={Boolean(state.fieldErrors?.password)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {state.fieldErrors?.password && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm" className="text-xs font-semibold">
              Xác nhận mật khẩu
            </Label>
            <Input
              id="reg-confirm"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={6}
              placeholder="Nhập lại mật khẩu"
              className="h-10"
              aria-invalid={Boolean(state.fieldErrors?.confirmPassword)}
            />
            {state.fieldErrors?.confirmPassword && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 font-semibold rounded-xl"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang tạo tài khoản...
              </>
            ) : (
              <>
                <UserPlus className="size-4" />
                Tạo tài khoản
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-xs sm:text-sm text-muted-foreground">
          Đã có tài khoản?{" "}
          <Link
            href={loginHref}
            className="font-semibold text-primary hover:underline underline-offset-4"
          >
            Đăng nhập ngay
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
