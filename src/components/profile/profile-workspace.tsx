"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Save,
  UserCircle2,
} from "lucide-react";
import {
  updateProfileNameAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast-provider";
import { newPasswordSchema } from "@/lib/auth/schemas";
import { createClient } from "@/utils/supabase/client";

const INITIAL_STATE: AuthActionState = { status: "idle" };

interface ProfileWorkspaceProps {
  initialFullName: string;
  email: string;
}

export function ProfileWorkspace({
  initialFullName,
  email,
}: ProfileWorkspaceProps) {
  const router = useRouter();
  const toast = useToast();

  // Phần 1: Đổi tên hiển thị
  const [nameState, nameFormAction, savingName] = React.useActionState(
    updateProfileNameAction,
    INITIAL_STATE
  );
  const lastHandledRef = React.useRef<AuthActionState>(INITIAL_STATE);

  React.useEffect(() => {
    if (nameState === lastHandledRef.current || nameState.status === "idle") {
      return;
    }
    lastHandledRef.current = nameState;
    if (nameState.status === "success" && nameState.message) {
      toast.success(nameState.message);
      router.refresh();
    } else if (nameState.status === "error" && nameState.message) {
      toast.error(nameState.message);
    }
  }, [nameState, router, toast]);

  // Phần 2: Đổi mật khẩu
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [passwordFeedback, setPasswordFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    const parsed = newPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? "Mật khẩu chưa hợp lệ.";
      setPasswordFeedback({ type: "error", message: msg });
      toast.error(msg);
      return;
    }

    setSavingPassword(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) {
        const msg = `Không đổi được mật khẩu: ${error.message}`;
        setPasswordFeedback({ type: "error", message: msg });
        toast.error(msg);
        return;
      }

      setPassword("");
      setConfirmPassword("");
      setPasswordFeedback({
        type: "success",
        message: "Đã đổi mật khẩu mới thành công!",
      });
      toast.success("Đã đổi mật khẩu mới thành công!");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Đã có lỗi xảy ra khi đổi mật khẩu.";
      setPasswordFeedback({ type: "error", message: msg });
      toast.error(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Phần 1: Cập nhật tên hiển thị */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <UserCircle2 className="size-5 text-primary" />
            Thông tin cá nhân
          </CardTitle>
          <CardDescription>
            Tên này sẽ hiển thị với người nhà trong các quỹ bạn tham gia.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={nameFormAction} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-sm font-semibold">Email tài khoản</Label>
              <Input value={email} disabled className="h-11 bg-muted/50" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name" className="text-sm font-semibold">
                Tên hiển thị *
              </Label>
              <Input
                id="profile-name"
                name="fullName"
                required
                defaultValue={initialFullName}
                placeholder="Ví dụ: Chị cả / Quang Huy"
                className="h-11 text-base"
              />
              {nameState.fieldErrors?.fullName && (
                <p className="text-xs text-destructive">
                  {nameState.fieldErrors.fullName}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={savingName}
              className="h-11 px-6 font-bold rounded-xl"
            >
              {savingName ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  Lưu tên hiển thị
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Phần 2: Đổi mật khẩu */}
      <Card className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <KeyRound className="size-5 text-primary" />
            Đổi mật khẩu
          </CardTitle>
          <CardDescription>
            Tối thiểu 6 ký tự. Nếu bạn đăng nhập bằng Google, có thể bỏ qua mục
            này hoặc đặt mật khẩu dự phòng.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            {passwordFeedback && (
              <div
                className={
                  passwordFeedback.type === "error"
                    ? "rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-start gap-2"
                    : "rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm text-primary flex items-start gap-2"
                }
              >
                {passwordFeedback.type === "error" ? (
                  <AlertCircle className="size-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                )}
                <span>{passwordFeedback.message}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="new-pw" className="text-sm font-semibold">
                Mật khẩu mới
              </Label>
              <div className="relative">
                <Input
                  id="new-pw"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  placeholder="Tối thiểu 6 ký tự"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-pw" className="text-sm font-semibold">
                Xác nhận mật khẩu mới
              </Label>
              <Input
                id="confirm-pw"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={6}
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="h-11"
              />
            </div>

            <Button
              type="submit"
              disabled={savingPassword}
              className="h-11 px-6 font-bold rounded-xl"
            >
              {savingPassword ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang cập nhật...
                </>
              ) : (
                <>
                  <KeyRound className="size-4" />
                  Đổi mật khẩu
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
