"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bell,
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
  MessageCircleHeart,
  MessageSquareHeart,
  Moon,
  Save,
  ShieldCheck,
  Smartphone,
  Sun,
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
import { Money, usePrivacy } from "@/components/PrivacyProvider";
import { useTheme } from "@/components/ThemeProvider";
import { useReminderTone } from "@/components/SavingsInsight";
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
  const { theme, toggleTheme } = useTheme();
  const { hideAmounts, toggleHideAmounts } = usePrivacy();
  const reminderTone = useReminderTone();
  const [activeTab, setActiveTab] = React.useState<"journey" | "settings">(
    "journey"
  );
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [isAdmin, setIsAdmin] = React.useState(false);

  const hasDistinction =
    stats.badges.length > 0 ||
    goals.some((g) => g.role === "OWNER" || g.role === "TREASURER");

  const jumpToSettingsSection = React.useCallback((sectionId: string) => {
    setActiveTab("settings");
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        document
          .getElementById(sectionId)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    });
  }, []);

  const reminderToneLabel =
    reminderTone === "warm"
      ? "Ấm áp"
      : reminderTone === "practical"
        ? "Thực tế"
        : "Đang tắt";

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
    <div className="space-y-6">
      {/* Thẻ đầu trang hồ sơ Warm Editorial */}
      <Card className="overflow-hidden rounded-2xl p-0 gap-0 border border-border bg-card">
        <div className="relative h-24 sm:h-28 bg-[#134E3A] dark:bg-[#16362B]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,169,98,0.22),transparent_60%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#D4A962]/60 to-transparent"
          />
        </div>
        <CardContent className="px-5 sm:px-7 pb-6">
          <div className="-mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              {/* Avatar lớn với viền kép cực mảnh (nền --card + vòng vàng đồng mỏng khi có badge/vai trò) */}
              <div className="relative w-fit">
                <div
                  className={cn(
                    "rounded-full bg-card p-[3px]",
                    hasDistinction
                      ? "ring-1 ring-accent-gold/75"
                      : "ring-1 ring-border"
                  )}
                >
                  <UserAvatar
                    userId={userId}
                    name={initialFullName || email}
                    avatarUrl={avatarUrl}
                    size="xl"
                    className="border-0"
                  />
                </div>
                <label
                  htmlFor="avatar-upload"
                  title="Đổi ảnh đại diện"
                  className={cn(
                    "absolute bottom-0.5 right-0.5 flex size-8 sm:size-9 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card cursor-pointer hover:bg-[color-mix(in_srgb,var(--primary),#000_14%)] transition-colors",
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
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
                    {initialFullName || email}
                  </h1>
                  {initialNickname && (
                    <Badge variant="gold">{initialNickname}</Badge>
                  )}
                </div>
                {initialBio ? (
                  <p className="text-sm text-muted-foreground max-w-md leading-relaxed">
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
      <Card className="rounded-2xl">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
            <div className="pb-3.5 sm:pb-0 sm:pr-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Tổng đã đóng góp
              </p>
              <p className="font-display text-2xl font-semibold text-primary tabular-nums">
                <Money amount={stats.totalContributed} />
              </p>
            </div>

            <div className="py-3.5 sm:py-0 sm:px-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Số quỹ đang tham gia
              </p>
              <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {goals.length} quỹ
              </p>
            </div>

            <div className="pt-3.5 sm:pt-0 sm:pl-5 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Số lần đóng góp
              </p>
              <p className="font-display text-2xl font-semibold text-foreground tabular-nums">
                {stats.contributionCount} lần
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Huy hiệu đạt được ({stats.badges.length})
            </p>
            <BadgeList badges={stats.badges} />
          </div>
        </CardContent>
      </Card>

      {/* Bố cục 2 tab gạch chân biên tập */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "journey" | "settings")}
        className="space-y-5"
      >
        <div className="border-b border-border">
          <TabsList variant="line" className="h-auto p-0 gap-6">
            <TabsTrigger
              value="journey"
              className="px-0 pb-3 pt-1 text-sm font-semibold data-active:text-primary after:bg-accent-gold group-data-horizontal/tabs:after:bottom-[-1px]"
            >
              Hành trình của tôi
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="px-0 pb-3 pt-1 text-sm font-semibold data-active:text-primary after:bg-accent-gold group-data-horizontal/tabs:after:bottom-[-1px]"
            >
              Cài đặt &amp; Bảo mật
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Hành trình của tôi */}
        <TabsContent value="journey" className="mt-0 space-y-5">
          <Card className="rounded-2xl overflow-hidden pb-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Các quỹ đang tham gia ({goals.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {goals.length === 0 ? (
                <p className="py-8 px-5 text-center text-sm text-muted-foreground border-t border-border/70">
                  Bạn chưa tham gia quỹ nào.
                </p>
              ) : (
                <div className="divide-y divide-border/70 border-t border-border/70">
                  {goals.map((g) => (
                    <Link
                      key={g.goalId}
                      href={`/goals/${g.goalId}`}
                      className="group flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-muted/35 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveGoalCover(g.coverImage, g.category)}
                          alt={g.name}
                          className="h-11 w-16 rounded-lg object-cover bg-muted shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                            {g.name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {ROLE_LABELS[g.role]}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-right tabular-nums">
                        <div>
                          <p className="text-sm font-semibold text-primary">
                            <Money amount={g.contributedTotal} />
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            đã xác nhận
                          </p>
                        </div>
                        <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl overflow-hidden pb-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Đóng góp gần nhất của bạn
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {recentEntries.length === 0 ? (
                <p className="py-8 px-5 text-center text-sm text-muted-foreground border-t border-border/70">
                  Chưa có khoản đóng góp nào.
                </p>
              ) : (
                <div className="divide-y divide-border/70 border-t border-border/70">
                  {recentEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="px-5 py-3.5 flex items-start justify-between gap-3"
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
                                  : "gold"
                            }
                          >
                            {LEDGER_STATUS_LABELS[entry.status]}
                          </Badge>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums shrink-0",
                          entry.status === "REJECTED"
                            ? "line-through text-muted-foreground"
                            : entry.amount >= 0
                              ? "text-primary"
                              : "text-destructive"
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
        <TabsContent value="settings" className="mt-0 space-y-5">
          <PushSettingsCard />
          <ReminderToneCard />

          <Card className="rounded-2xl">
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
                  className="w-full sm:w-auto h-11 px-6 font-semibold rounded-xl"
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

          <Card className="rounded-2xl">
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
                  className="w-full sm:w-auto h-11 px-6 font-semibold rounded-xl"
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

      {/* Nhóm Cài đặt nhanh kiểu list iOS cao cấp */}
      <section className="space-y-2.5">
        <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Cài đặt nhanh
        </p>
        <Card className="rounded-2xl overflow-hidden py-0 gap-0">
          <CardContent className="p-0 divide-y divide-border/70">
            {/* Dark Mode */}
            <div className="px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-foreground">
                  {theme === "dark" ? (
                    <Sun className="size-4 text-accent-gold" />
                  ) : (
                    <Moon className="size-4 text-primary" />
                  )}
                </span>
                <span className="text-sm font-medium text-foreground">
                  Giao diện tối (Dark Mode)
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={theme === "dark"}
                aria-label="Bật hoặc tắt giao diện tối"
                onClick={toggleTheme}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  theme === "dark" ? "bg-primary" : "bg-muted border border-border"
                )}
              >
                <span
                  className={cn(
                    "inline-block size-4.5 transform rounded-full bg-card shadow-xs transition-transform",
                    theme === "dark" ? "translate-x-5.5" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>

            {/* Ẩn tiền (Privacy Mode) */}
            <div className="px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3">
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  {hideAmounts ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </span>
                <span className="text-sm font-medium text-foreground">
                  Ẩn số tiền nhạy cảm
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={hideAmounts}
                aria-label="Bật hoặc tắt chế độ ẩn số tiền"
                onClick={toggleHideAmounts}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  hideAmounts ? "bg-primary" : "bg-muted border border-border"
                )}
              >
                <span
                  className={cn(
                    "inline-block size-4.5 transform rounded-full bg-card shadow-xs transition-transform",
                    hideAmounts ? "translate-x-5.5" : "translate-x-0.5"
                  )}
                />
              </button>
            </div>

            {/* Thông báo đẩy */}
            <button
              type="button"
              onClick={() => jumpToSettingsSection("push-settings")}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <Bell className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Thông báo đẩy
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </button>

            {/* Lời nhắc tiết kiệm */}
            <button
              type="button"
              onClick={() => jumpToSettingsSection("reminder-tone")}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-accent-gold">
                  <MessageCircleHeart className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Lời nhắc tiết kiệm
                </span>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                <span>{reminderToneLabel}</span>
                <ChevronRight className="size-4" />
              </span>
            </button>

            {/* Hướng dẫn */}
            <button
              type="button"
              onClick={openOnboarding}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <BookOpen className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Hướng dẫn sử dụng
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </button>

            <button
              type="button"
              onClick={openInstallGuide}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <Smartphone className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Hướng dẫn cài app lên điện thoại
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </button>

            {/* Góp ý / Báo lỗi */}
            <button
              type="button"
              onClick={() => setFeedbackOpen(true)}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <MessageSquareHeart className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Góp ý / Báo lỗi
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </button>

            <Link
              href="/"
              className="md:hidden w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <Calculator className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Tính nhanh mục tiêu ước mơ
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </Link>

            {/* Về CoNest & Tác giả */}
            <Link
              href="/about"
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left hover:bg-muted/40 transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-primary">
                  <Info className="size-4" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Về CoNest &amp; Tác giả ({CREATOR.appVersion})
                </span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground shrink-0" />
            </Link>

            {/* Trung tâm Quản trị (Admin) */}
            {isAdmin && (
              <Link
                href="/admin"
                className="w-full px-5 py-3.5 min-h-[52px] flex items-center justify-between gap-3 text-left bg-accent-gold/[0.06] hover:bg-accent-gold/[0.12] transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-accent-gold/45 bg-accent-gold/12 text-[#8A6325] dark:text-accent-gold">
                    <ShieldCheck className="size-4" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">
                    Trung tâm Quản trị (Admin)
                  </span>
                </span>
                <ChevronRight className="size-4 text-accent-gold shrink-0" />
              </Link>
            )}
          </CardContent>
        </Card>
      </section>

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
