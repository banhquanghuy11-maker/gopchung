"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calculator,
  Camera,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  Lock,
  MessageSquareHeart,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCircle2,
} from "lucide-react";
import {
  updateProfileAvatarAction,
  updateProfileNameAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { BadgeList } from "@/components/badge-list";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { SignOutButton } from "@/components/SignOutButton";
import { UserAvatar } from "@/components/UserAvatar";
import { Money } from "@/components/PrivacyProvider";
import { useGuide } from "@/components/GuideProvider";
import { Badge } from "@/components/ui/badge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PushSettingsCard } from "@/components/profile/push-settings-card";
import { ReminderToneCard } from "@/components/profile/reminder-tone-card";
import { useToast } from "@/components/toast-provider";
import { CREATOR } from "@/lib/creator";
import { newPasswordSchema } from "@/lib/auth/schemas";
import type { ContributionStats } from "@/lib/badges";
import { resolveGoalCover } from "@/lib/dreams";
import { formatDateVN } from "@/lib/format";
import {
  LEDGER_STATUS_LABELS,
  ROLE_LABELS,
  type GoalMemberRole,
  type LedgerEntryStatus,
} from "@/types/database";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

const INITIAL_STATE: AuthActionState = { status: "idle" };
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2MB
const ALLOWED_AVATAR_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export interface ProfileGoalSummary {
  goalId: string;
  name: string;
  category: string;
  coverImage: string;
  role: GoalMemberRole;
  contributedTotal: number;
}

export interface ProfileRecentEntry {
  id: string;
  goalId: string;
  goalName: string;
  amount: number;
  status: LedgerEntryStatus;
  transactionDate: string;
  note: string | null;
}

interface ProfileWorkspaceProps {
  userId: string;
  email: string;
  initialFullName: string;
  initialNickname: string;
  initialBio: string;
  initialAvatarUrl: string | null;
  stats: ContributionStats;
  goals: ProfileGoalSummary[];
  recentEntries: ProfileRecentEntry[];
}

export function ProfileWorkspace({
  userId,
  email,
  initialFullName,
  initialNickname,
  initialBio,
  initialAvatarUrl,
  stats,
  goals,
  recentEntries,
}: ProfileWorkspaceProps) {
  const router = useRouter();
  const toast = useToast();
  const { openOnboarding, openInstallGuide } = useGuide();
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [isAdmin, setIsAdmin] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    const checkAdmin = async () => {
      try {
        const res = await fetch("/api/admin/me");
        if (!res.ok) return;
        const data = (await res.json()) as { isAdmin?: boolean };
        if (!cancelled && data.isAdmin === true) {
          setIsAdmin(true);
        }
      } catch {
        // Bỏ qua lỗi mạng nhẹ
      }
    };
    void checkAdmin();
    return () => {
      cancelled = true;
    };
  }, []);

  // Avatar upload state
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    initialAvatarUrl
  );
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  // Form hồ sơ cá nhân
  const [bioDraft, setBioDraft] = React.useState(initialBio);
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

  // Đổi mật khẩu
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [passwordFeedback, setPasswordFeedback] = React.useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const ext = ALLOWED_AVATAR_MIME[file.type];
    if (!ext) {
      toast.error("Chỉ hỗ trợ ảnh đại diện định dạng JPG, PNG, WEBP hoặc GIF.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Ảnh đại diện tối đa 2 MB. Vui lòng chọn ảnh nhẹ hơn.");
      e.target.value = "";
      return;
    }

    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, file, {
          contentType: file.type,
          upsert: true,
        });

      if (uploadError) {
        toast.error(`Tải ảnh đại diện thất bại: ${uploadError.message}`);
        return;
      }

      const { data: publicData } = supabase.storage
        .from("avatars")
        .getPublicUrl(filePath);

      const newUrl = publicData.publicUrl;
      const result = await updateProfileAvatarAction(newUrl);

      if (result.status === "error") {
        toast.error(result.message ?? "Chưa lưu được ảnh đại diện.");
        return;
      }

      setAvatarUrl(newUrl);
      toast.success("Đã cập nhật ảnh đại diện!");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Chưa tải được ảnh đại diện."
      );
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    const result = await updateProfileAvatarAction(null);
    setUploadingAvatar(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Chưa xóa được ảnh đại diện.");
      return;
    }

    setAvatarUrl(null);
    toast.success("Đã xóa ảnh đại diện, quay về mặc định.");
    router.refresh();
  };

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
      {/* Thẻ đầu trang hồ sơ hiện đại */}
      <Card className="overflow-hidden rounded-3xl p-0 gap-0 shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="h-24 sm:h-28 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600" />
        <CardContent className="px-5 sm:px-7 pb-6">
          <div className="-mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              {/* Avatar lớn + nút máy ảnh */}
              <div className="relative w-fit">
                <UserAvatar
                  userId={userId}
                  name={initialFullName || email}
                  avatarUrl={avatarUrl}
                  size="xl"
                  className="ring-4 ring-white dark:ring-slate-900 shadow-md"
                />
                <label
                  htmlFor="avatar-upload"
                  title="Đổi ảnh đại diện"
                  className={cn(
                    "absolute bottom-0 right-0 flex size-8 sm:size-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md ring-2 ring-white dark:ring-slate-900 cursor-pointer hover:bg-primary/90 transition-colors",
                    uploadingAvatar && "pointer-events-none opacity-70"
                  )}
                >
                  {uploadingAvatar ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Camera className="size-4" />
                  )}
                  <input
                    ref={avatarInputRef}
                    id="avatar-upload"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAvatarFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1 pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {initialFullName || email}
                  </h1>
                  {initialNickname && (
                    <Badge className="bg-emerald-100 text-emerald-900 border border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800 font-semibold">
                      {initialNickname}
                    </Badge>
                  )}
                </div>
                {initialBio ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
                    {initialBio}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Thêm danh xưng trong nhà hoặc câu động lực ở tab Cài đặt &amp;
                    Bảo mật.
                  </p>
                )}
              </div>
            </div>

            {avatarUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingAvatar}
                onClick={handleRemoveAvatar}
                className="h-8 text-xs text-muted-foreground hover:text-destructive hover:border-destructive/40 w-fit"
              >
                <Trash2 className="size-3.5" />
                Xóa ảnh
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Thẻ thống kê cá nhân & huy hiệu cột mốc */}
      <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/70 p-4 space-y-0.5">
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300">
                Tổng đã đóng góp
              </p>
              <p className="text-xl sm:text-2xl font-bold text-emerald-950 dark:text-emerald-100 tabular-nums">
                <Money amount={stats.totalContributed} />
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-4 space-y-0.5">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Số quỹ đang tham gia
              </p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {goals.length} quỹ
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-4 space-y-0.5">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Số lần đóng góp
              </p>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {stats.contributionCount} lần
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Huy hiệu đạt được ({stats.badges.length})
            </p>
            <BadgeList badges={stats.badges} />
          </div>
        </CardContent>
      </Card>

      {/* Bố cục 2 tab gọn */}
      <Tabs defaultValue="journey" className="space-y-4">
        <TabsList className="h-11 sm:h-10 p-1 w-full sm:w-auto">
          <TabsTrigger value="journey" className="flex-1 sm:flex-none px-4 text-sm font-semibold">
            Hành trình của tôi
          </TabsTrigger>
          <TabsTrigger value="settings" className="flex-1 sm:flex-none px-4 text-sm font-semibold">
            Cài đặt &amp; Bảo mật
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Hành trình của tôi */}
        <TabsContent value="journey" className="mt-0 space-y-4">
          <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-base sm:text-lg">
                Các quỹ đang tham gia ({goals.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {goals.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Bạn chưa tham gia quỹ nào.
                </p>
              ) : (
                goals.map((g) => (
                  <Link
                    key={g.goalId}
                    href={`/goals/${g.goalId}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3 hover:border-primary/40 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/30 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveGoalCover(g.coverImage, g.category)}
                        alt={g.name}
                        className="h-12 w-16 rounded-lg object-cover bg-slate-200 dark:bg-slate-800 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                          {g.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {ROLE_LABELS[g.role]}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-right tabular-nums">
                      <div>
                        <p className="text-sm font-bold text-primary">
                          <Money amount={g.contributedTotal} />
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          đã xác nhận
                        </p>
                      </div>
                      <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" />
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-base sm:text-lg">
                Đóng góp gần nhất của bạn
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentEntries.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Chưa có khoản đóng góp nào.
                </p>
              ) : (
                <div className="divide-y divide-border/60">
                  {recentEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="py-3 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {entry.goalName}
                          {entry.note ? (
                            <span className="font-normal text-muted-foreground">
                              {" "}
                              — {entry.note}
                            </span>
                          ) : null}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                          <span>
                            {formatDateVN(
                              String(entry.transactionDate).slice(0, 10)
                            )}
                          </span>
                          <Badge
                            variant={
                              entry.status === "VERIFIED"
                                ? "default"
                                : entry.status === "REJECTED"
                                  ? "destructive"
                                  : "secondary"
                            }
                            className={cn(
                              "text-[10px] h-5",
                              entry.status === "PENDING" &&
                                "bg-amber-100 text-amber-900 border border-amber-300"
                            )}
                          >
                            {LEDGER_STATUS_LABELS[entry.status]}
                          </Badge>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "text-sm font-bold tabular-nums shrink-0",
                          entry.status === "REJECTED"
                            ? "line-through text-muted-foreground"
                            : entry.amount >= 0
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                        )}
                      >
                        <Money
                          amount={entry.amount}
                          prefix={entry.amount >= 0 ? "+" : ""}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Cài đặt & Bảo mật */}
        <TabsContent value="settings" className="mt-0 space-y-4">
          <PushSettingsCard />
          <ReminderToneCard />

          <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <UserCircle2 className="size-5 text-primary" />
                Thông tin cá nhân
              </CardTitle>
              <CardDescription>
                Cập nhật tên, danh xưng thân mật và câu động lực hiển thị với
                người nhà trong quỹ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={nameFormAction} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold">Email tài khoản</Label>
                  <Input value={email} disabled className="h-11 bg-muted/50" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="profile-name"
                      className="text-sm font-semibold"
                    >
                      Tên hiển thị *
                    </Label>
                    <Input
                      id="profile-name"
                      name="fullName"
                      required
                      defaultValue={initialFullName}
                      placeholder="Ví dụ: Quang Huy"
                      className="h-11 text-base"
                    />
                    {nameState.fieldErrors?.fullName && (
                      <p className="text-xs text-destructive">
                        {nameState.fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="profile-nickname"
                      className="text-sm font-semibold"
                    >
                      Danh xưng trong nhà (tùy chọn)
                    </Label>
                    <Input
                      id="profile-nickname"
                      name="nickname"
                      maxLength={30}
                      defaultValue={initialNickname}
                      placeholder="Ví dụ: Chị Hai, Út, Ba..."
                      className="h-11 text-base"
                    />
                    {nameState.fieldErrors?.nickname && (
                      <p className="text-xs text-destructive">
                        {nameState.fieldErrors.nickname}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label
                      htmlFor="profile-bio"
                      className="text-sm font-semibold"
                    >
                      Câu động lực ngắn (tùy chọn)
                    </Label>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {bioDraft.length}/120
                    </span>
                  </div>
                  <Input
                    id="profile-bio"
                    name="bio"
                    maxLength={120}
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder="Ví dụ: Cố gắng Tết này cả nhà có nhà mới!"
                    className="h-11"
                  />
                  {nameState.fieldErrors?.bio && (
                    <p className="text-xs text-destructive">
                      {nameState.fieldErrors.bio}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={savingName}
                  className="w-full sm:w-auto h-11 px-6 font-bold rounded-xl"
                >
                  {savingName ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" />
                      Lưu thông tin hồ sơ
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <KeyRound className="size-5 text-primary" />
                Đổi mật khẩu
              </CardTitle>
              <CardDescription>
                Tối thiểu 6 ký tự. Nếu bạn đăng nhập bằng Google, có thể bỏ qua
                mục này hoặc đặt mật khẩu dự phòng.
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
                      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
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
                  className="w-full sm:w-auto h-11 px-6 font-bold rounded-xl"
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
        </TabsContent>
      </Tabs>

      {/* Trợ giúp & Cài đặt ứng dụng */}
      <Card className="rounded-2xl shadow-sm bg-white dark:bg-slate-900 dark:border-slate-800 overflow-hidden">
        <CardContent className="p-0 divide-y divide-border/70">
          <button
            type="button"
            onClick={openOnboarding}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-muted/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BookOpen className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Xem lại hướng dẫn sử dụng
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </button>

          <button
            type="button"
            onClick={openInstallGuide}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-muted/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Smartphone className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Hướng dẫn cài app lên điện thoại
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setFeedbackOpen(true)}
            className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-muted/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <MessageSquareHeart className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Góp ý / Báo lỗi
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </button>

          <Link
            href="/"
            className="md:hidden w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Calculator className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Tính nhanh mục tiêu ước mơ
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </Link>

          <Link
            href="/about"
            className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/60 transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Info className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Về CoNest &amp; Tác giả ({CREATOR.appVersion})
              </span>
            </span>
            <ChevronRight className="size-4 text-muted-foreground shrink-0" />
          </Link>

          {isAdmin && (
            <Link
              href="/admin"
              className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left bg-indigo-50/60 dark:bg-indigo-950/30 hover:bg-indigo-100/60 dark:hover:bg-indigo-950/50 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300">
                  <ShieldCheck className="size-4" />
                </span>
                <span className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                  Trung tâm Quản trị (Admin)
                </span>
              </span>
              <ChevronRight className="size-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            </Link>
          )}
        </CardContent>
      </Card>

      <FeedbackDialog open={feedbackOpen} onOpenChange={setFeedbackOpen} />

      {/* Nút đăng xuất trên mobile (vì Top Header mobile đã rút gọn) */}
      <div className="md:hidden pt-1">
        <SignOutButton
          showLabel
          className="w-full h-11 rounded-xl font-semibold text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
        />
      </div>

      {/* Ghi chú bảo mật tinh tế */}
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground px-2 pt-1">
        <Lock className="size-3.5 text-primary shrink-0" />
        <span>
          Thông tin thu nhập và chi tiêu cá nhân luôn riêng tư tuyệt đối, không
          hiển thị trên hồ sơ công khai với thành viên khác.
        </span>
      </p>
    </div>
  );
}
