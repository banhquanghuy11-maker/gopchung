"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { signInAction, type AuthActionState } from "@/app/auth/actions";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface LoginFormProps {
  supabaseConfigured: boolean;
  nextPath?: string;
  authError?: string;
}

export function LoginForm({
  supabaseConfigured,
  nextPath,
  authError,
}: LoginFormProps) {
  const [state, formAction, isPending] = React.useActionState(
    signInAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = React.useState(false);

  const registerHref = nextPath
    ? `/register?next=${encodeURIComponent(nextPath)}`
    : "/register";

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
              <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để kích hoạt đăng nhập.
            </p>
          </div>
        )}

        {(authError === "callback_failed" ||
          (state.status === "error" && state.message)) && (
          <div
            role="alert"
            className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs sm:text-sm text-destructive flex items-start gap-2"
          >
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>
              {state.status === "error" && state.message
                ? state.message
                : "Liên kết xác thực đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại."}
            </span>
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
            <Label htmlFor="login-email" className="text-xs font-semibold">
              Email
            </Label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="ban@example.com"
              className="h-10"
              aria-invalid={Boolean(state.fieldErrors?.email)}
            />
            {state.fieldErrors?.email && (
              <p className="text-xs text-destructive">{state.fieldErrors.email}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password" className="text-xs font-semibold">
              Mật khẩu
            </Label>
            <div className="relative">
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder="••••••••"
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
            <div className="flex items-center justify-between pt-0.5">
              {state.fieldErrors?.password ? (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.password}
                </p>
              ) : (
                <span />
              )}
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-primary hover:underline underline-offset-4"
              >
                Quên mật khẩu?
              </Link>
            </div>
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full h-11 font-semibold rounded-xl"
          >
            {isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Đang đăng nhập...
              </>
            ) : (
              <>
                <LogIn className="size-4" />
                Đăng nhập
              </>
            )}
          </Button>
        </form>

        <p className="text-center text-xs sm:text-sm text-muted-foreground">
          Chưa có tài khoản?{" "}
          <Link
            href={registerHref}
            className="font-semibold text-primary hover:underline underline-offset-4"
          >
            Đăng ký miễn phí
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
