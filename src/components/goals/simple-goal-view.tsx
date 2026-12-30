"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Archive,
  CalendarClock,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileImage,
  Flag,
  Image as ImageIcon,
  Landmark,
  Link2,
  Loader2,
  LogOut,
  MoreHorizontal,
  Pencil,
  Plus,
  QrCode,
  RotateCcw,
  Settings,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { BadgeList } from "@/components/badge-list";
import { AnimatedMoney } from "@/components/AnimatedMoney";
import { MonthlyChart } from "@/components/MonthlyChart";
import { Money, usePrivacy } from "@/components/PrivacyProvider";
import { SavingsInsight } from "@/components/SavingsInsight";
import { UserAvatar } from "@/components/UserAvatar";
import { MoneyInput } from "@/components/money-input";
import { CoverPicker } from "@/components/goals/cover-picker";
import { GoalCoverBanner } from "@/components/goals/goal-cover-banner";
import { SummaryCardDialog } from "@/components/goals/summary-card-dialog";
import { useToast } from "@/components/toast-provider";
import {
  createLedgerEntryAction,
  createSpecialEntryAction,
  deleteGoalAction,
  deleteMilestoneAction,
  getReceiptSignedUrlAction,
  leaveGoalAction,
  removeMemberAction,
  reviewLedgerEntryAction,
  saveMilestoneAction,
  saveSimpleMonthlyTargetAction,
  seedDefaultMilestonesAction,
  toggleEntryReactionAction,
  updateGoalBankAction,
  updateGoalSettingsAction,
  updateGoalStatusAction,
  updateMemberRoleAction,
  updateReminderDayAction,
} from "@/app/goals/actions";
import { computeContributionBadges } from "@/lib/badges";
import {
  VIETNAM_BANKS,
  buildTransferContent,
  buildVietQrUrl,
  findBankByBin,
} from "@/lib/banks";
import { buildMonthlyReminderIcs } from "@/lib/calendarReminder";
import {
  getDreamByCategory,
  resolveGoalCover,
  type DreamCategory,
} from "@/lib/dreams";
import {
  computeProgressPercent,
  resolveEntryType,
  toISODateLocal,
  toMonthYear,
  type GoalFinancialSummary,
  type MonthlyGrowthForecast,
} from "@/lib/finance/goalHelpers";
import {
  calculateMonthlyStreak,
  estimateDaysSaved,
} from "@/lib/motivation";
import {
  estimateMonthsRemaining,
  formatSimpleDuration,
} from "@/lib/finance/simpleGoal";
import { formatDateVN } from "@/lib/format";
import {
  buildExportFilename,
  buildLedgerCsv,
  slugifyVietnamese,
} from "@/lib/exportCsv";
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  MAX_RECEIPT_SIZE_BYTES,
} from "@/lib/phase2/schemas";
import {
  ENTRY_TYPE_LABELS,
  LEDGER_STATUS_LABELS,
  ROLE_LABELS,
  type EntryReactionRow,
  type EntryType,
  type GoalMemberRole,
  type GoalMilestoneRow,
  type GoalRow,
  type LedgerEntryRow,
  type LedgerEntryStatus,
  type MemberWithProfile,
  type ReactionEmoji,
} from "@/types/database";
import { createClient } from "@/utils/supabase/client";
import { cn } from "@/lib/utils";

export interface SimpleMemberCardData extends MemberWithProfile {
  monthlyTarget: number;
}

interface SimpleGoalViewProps {
  goal: GoalRow;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: GoalMemberRole;
  verifiedBalance: number;
  financials: GoalFinancialSummary;
  milestones: GoalMilestoneRow[];
  monthlyForecast: MonthlyGrowthForecast;
  entries: LedgerEntryRow[];
  members: SimpleMemberCardData[];
  memberNames: Record<string, string>;
  memberAvatars: Record<string, string | null>;
  initialReactions: EntryReactionRow[];
}

async function fireCelebrationConfetti(isMilestone = false): Promise<void> {
  try {
    const confettiModule = await import("canvas-confetti");
    const confetti = confettiModule.default;
    confetti({
      particleCount: isMilestone ? 95 : 65,
      spread: isMilestone ? 76 : 58,
      origin: { y: 0.65 },
      colors: ["#10b981", "#14b8a6", "#f59e0b", "#38bdf8", "#a78bfa"],
      disableForReducedMotion: true,
    });
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ canvas
  }
}

const REACTION_OPTIONS: Array<{ emoji: ReactionEmoji; icon: string; label: string }> = [
  { emoji: "heart", icon: "❤️", label: "Thả tim" },
  { emoji: "clap", icon: "👏", label: "Vỗ tay" },
  { emoji: "fire", icon: "🔥", label: "Tiếp lửa" },
];

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement("input");
    input.value = text;
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    document.body.removeChild(input);
  }
}

const emptySubscribe = () => () => {};

export function SimpleGoalView({
  goal,
  currentUserId,
  currentUserName,
  currentUserRole,
  verifiedBalance,
  financials,
  milestones,
  monthlyForecast,
  entries,
  members,
  memberNames,
  memberAvatars,
  initialReactions,
}: SimpleGoalViewProps) {
  const router = useRouter();
  const toast = useToast();
  const { hideAmounts } = usePrivacy();
  const canRecord = currentUserRole !== "VIEWER";
  const canConfirm =
    currentUserRole === "OWNER" || currentUserRole === "TREASURER";
  const isOwner = currentUserRole === "OWNER";
  const isArchived = goal.status === "ARCHIVED";
  const dream = getDreamByCategory(goal.category);

  const hasBankAccount = Boolean(
    goal.bank_bin && goal.bank_account_no && goal.bank_account_name
  );
  const transferContent = React.useMemo(
    () => buildTransferContent(currentUserName),
    [currentUserName]
  );

  // Origin lấy phía client qua useSyncExternalStore (SSR-safe, không gây warning React 19)
  const origin = React.useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ""
  );
  const inviteLink = origin
    ? `${origin}/join/${goal.invite_code}`
    : `/join/${goal.invite_code}`;

  const targetAmount = Number(goal.target_amount);
  const progressPercent = computeProgressPercent(verifiedBalance, targetAmount);
  const clampedPercent = Math.min(100, Math.max(0, progressPercent));
  const totalMonthlyTarget = members.reduce(
    (sum, m) => sum + Math.max(0, m.monthlyTarget),
    0
  );
  const monthsRemaining = estimateMonthsRemaining(
    targetAmount,
    verifiedBalance,
    totalMonthlyTarget
  );
  const goalMonthlyStreak = React.useMemo(
    () => calculateMonthlyStreak(entries, new Date()),
    [entries]
  );
  const hasContributedThisMonth = React.useMemo(() => {
    const currentMonth = toMonthYear(new Date());
    return entries.some(
      (e) =>
        e.user_id === currentUserId &&
        e.status !== "REJECTED" &&
        resolveEntryType(e) === "CONTRIBUTION" &&
        String(e.transaction_date).slice(0, 7) === currentMonth
    );
  }, [entries, currentUserId]);
  const pendingCount = entries.filter((e) => e.status === "PENDING").length;
  const rejectedCount = entries.filter((e) => e.status === "REJECTED").length;
  const totalMemberVerified = members.reduce(
    (sum, m) => sum + Math.max(0, m.verifiedTotal),
    0
  );

  // Mobile navigation tabs (Tổng quan / Lịch sử / Thành viên) & Bottom Sheet thao tác phụ
  const [mobileTab, setMobileTab] = React.useState<
    "overview" | "history" | "members"
  >("overview");
  const [moreSheetOpen, setMoreSheetOpen] = React.useState(false);

  // Dialog ghi nhận giao dịch (3 tab cho OWNER/TREASURER: Đóng góp / Lãi tiết kiệm / Giải ngân)
  const [contributeOpen, setContributeOpen] = React.useState(false);
  const [recordMode, setRecordMode] = React.useState<EntryType>("CONTRIBUTION");
  const [amount, setAmount] = React.useState(0);
  const [debouncedQrAmount, setDebouncedQrAmount] = React.useState(0);
  const [qrLoading, setQrLoading] = React.useState(false);
  const [qrError, setQrError] = React.useState(false);
  const [savingQr, setSavingQr] = React.useState(false);
  const [txDate, setTxDate] = React.useState(() => toISODateLocal(new Date()));
  const [note, setNote] = React.useState("");
  const [receiptFile, setReceiptFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [contributeError, setContributeError] = React.useState<string | null>(
    null
  );
  const submitKeyRef = React.useRef<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Dialog Cột mốc hành trình (Milestones)
  const [milestoneDialogOpen, setMilestoneDialogOpen] = React.useState(false);
  const [editingMilestoneId, setEditingMilestoneId] = React.useState<
    string | null
  >(null);
  const [milestoneTitle, setMilestoneTitle] = React.useState("");
  const [milestoneTarget, setMilestoneTarget] = React.useState(0);
  const [savingMilestone, setSavingMilestone] = React.useState(false);
  const [seedingMilestones, setSeedingMilestones] = React.useState(false);
  const [deletingMilestoneId, setDeletingMilestoneId] = React.useState<
    string | null
  >(null);

  // Dialog Lịch nhắc đóng quỹ hằng tháng (.ics)
  const [reminderOpen, setReminderOpen] = React.useState(false);
  const [reminderDay, setReminderDay] = React.useState<number>(
    Math.max(1, Math.min(28, Number(goal.reminder_day) || 5))
  );
  const [savingReminderDay, setSavingReminderDay] = React.useState(false);

  // Dialog Thẻ ảnh báo cáo tháng (Canvas 2D)
  const [summaryOpen, setSummaryOpen] = React.useState(false);

  const sortedMilestones = React.useMemo(
    () =>
      [...milestones].sort(
        (a, b) =>
          Number(a.target_amount) - Number(b.target_amount) ||
          Number(a.sort_order) - Number(b.sort_order)
      ),
    [milestones]
  );

  const nextMilestoneIndex = React.useMemo(
    () =>
      sortedMilestones.findIndex(
        (m) => verifiedBalance < Number(m.target_amount)
      ),
    [sortedMilestones, verifiedBalance]
  );

  React.useEffect(() => {
    if (!contributeOpen || !hasBankAccount || recordMode !== "CONTRIBUTION") {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQrAmount(amount);
      setQrLoading(true);
      setQrError(false);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [amount, contributeOpen, hasBankAccount, recordMode]);

  const vietQrUrl = React.useMemo(() => {
    if (!hasBankAccount) {
      return null;
    }
    return buildVietQrUrl({
      bankBin: goal.bank_bin!,
      accountNo: goal.bank_account_no!,
      accountName: goal.bank_account_name!,
      amount: debouncedQrAmount,
      addInfo: transferContent,
    });
  }, [
    hasBankAccount,
    goal.bank_bin,
    goal.bank_account_no,
    goal.bank_account_name,
    debouncedQrAmount,
    transferContent,
  ]);

  // Dialog cập nhật tài khoản nhận quỹ nhanh
  const [bankDialogOpen, setBankDialogOpen] = React.useState(false);
  const [bankBin, setBankBin] = React.useState(goal.bank_bin ?? "");
  const [bankAccountNo, setBankAccountNo] = React.useState(
    goal.bank_account_no ?? ""
  );
  const [bankAccountName, setBankAccountName] = React.useState(
    goal.bank_account_name ?? ""
  );
  const [savingBank, setSavingBank] = React.useState(false);
  const [bankError, setBankError] = React.useState<string | null>(null);

  // Dialog Cài đặt quỹ (Edit / Archive / Delete / Leave)
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [editName, setEditName] = React.useState(goal.name);
  const [editDesc, setEditDesc] = React.useState(goal.description ?? "");
  const [editTarget, setEditTarget] = React.useState(Number(goal.target_amount));
  const [editCategory, setEditCategory] = React.useState<DreamCategory>(
    dream.id
  );
  const [editCover, setEditCover] = React.useState(
    resolveGoalCover(goal.cover_image, goal.category)
  );
  const [editBankBin, setEditBankBin] = React.useState(goal.bank_bin ?? "");
  const [editBankNo, setEditBankNo] = React.useState(goal.bank_account_no ?? "");
  const [editBankName, setEditBankName] = React.useState(
    goal.bank_account_name ?? ""
  );
  const [savingSettings, setSavingSettings] = React.useState(false);
  const [settingsError, setSettingsError] = React.useState<string | null>(null);
  const [statusUpdating, setStatusUpdating] = React.useState(false);

  // Dialog xác nhận xóa quỹ (OWNER nhập đúng tên quỹ)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [confirmDeleteName, setConfirmDeleteName] = React.useState("");
  const [deletingGoal, setDeletingGoal] = React.useState(false);

  // Dialog xác nhận rời quỹ (non-OWNER)
  const [leaveDialogOpen, setLeaveDialogOpen] = React.useState(false);
  const [leavingGoal, setLeavingGoal] = React.useState(false);

  // Dialog xác nhận gỡ thành viên (OWNER)
  const [removeTarget, setRemoveTarget] =
    React.useState<SimpleMemberCardData | null>(null);
  const [removingMember, setRemovingMember] = React.useState(false);

  // Dialog mời người nhà
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState(false);

  // Dialog sửa mức góp dự kiến/tháng của chính mình
  const [editTargetOpen, setEditTargetOpen] = React.useState(false);
  const [myMonthlyDraft, setMyMonthlyDraft] = React.useState(() => {
    const me = members.find((m) => m.userId === currentUserId);
    return me?.monthlyTarget ?? 0;
  });
  const [savingTarget, setSavingTarget] = React.useState(false);
  const [targetError, setTargetError] = React.useState<string | null>(null);

  // State cảm xúc động viên (optimistic UI)
  const [reactions, setReactions] =
    React.useState<EntryReactionRow[]>(initialReactions);
  const [togglingReactionKey, setTogglingReactionKey] = React.useState<
    string | null
  >(null);

  const handleToggleReaction = async (entryId: string, emoji: ReactionEmoji) => {
    const key = `${entryId}:${emoji}`;
    if (togglingReactionKey === key) {
      return;
    }

    const previous = reactions;
    const exists = previous.some(
      (r) => r.entry_id === entryId && r.user_id === currentUserId && r.emoji === emoji
    );

    const optimisticNext = exists
      ? previous.filter(
          (r) =>
            !(
              r.entry_id === entryId &&
              r.user_id === currentUserId &&
              r.emoji === emoji
            )
        )
      : [
          ...previous,
          {
            id: `temp-${key}`,
            entry_id: entryId,
            user_id: currentUserId,
            emoji,
          },
        ];

    setReactions(optimisticNext);
    setTogglingReactionKey(key);

    const result = await toggleEntryReactionAction({
      goalId: goal.id,
      entryId,
      emoji,
    });

    setTogglingReactionKey(null);

    if (result.status === "error") {
      setReactions(previous);
      toast.error(result.message ?? "Chưa cập nhật được cảm xúc.");
      return;
    }

    router.refresh();
  };

  // Dialog lịch sử đóng góp riêng của từng thành viên
  const [selectedMember, setSelectedMember] =
    React.useState<SimpleMemberCardData | null>(null);

  // Dialog xem ảnh chuyển khoản (Signed URL 60s)
  const [receiptModalOpen, setReceiptModalOpen] = React.useState(false);
  const [receiptLoading, setReceiptLoading] = React.useState(false);
  const [receiptSignedUrl, setReceiptSignedUrl] = React.useState<string | null>(
    null
  );
  const [receiptError, setReceiptError] = React.useState<string | null>(null);

  // Bộ lọc danh sách chung
  const [memberFilter, setMemberFilter] = React.useState<string>("ALL");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | LedgerEntryStatus
  >("ALL");
  const [typeFilter, setTypeFilter] = React.useState<"ALL" | EntryType>("ALL");

  const [reviewingId, setReviewingId] = React.useState<string | null>(null);
  const [updatingRoleUserId, setUpdatingRoleUserId] = React.useState<
    string | null
  >(null);
  const [banner, setBanner] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const filteredEntries = React.useMemo(() => {
    return entries.filter((entry) => {
      if (memberFilter !== "ALL" && entry.user_id !== memberFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && entry.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "ALL" && resolveEntryType(entry) !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [entries, memberFilter, statusFilter, typeFilter]);

  // Chỉ lấy khoản đóng góp (CONTRIBUTION) cho hồ sơ cá nhân thành viên
  const selectedMemberEntries = React.useMemo(() => {
    if (!selectedMember) {
      return [];
    }
    return entries.filter(
      (e) =>
        e.user_id === selectedMember.userId &&
        resolveEntryType(e) === "CONTRIBUTION"
    );
  }, [entries, selectedMember]);

  const selectedMemberVerifiedEntries = React.useMemo(() => {
    return selectedMemberEntries.filter((e) => e.status === "VERIFIED");
  }, [selectedMemberEntries]);

  const selectedMemberShare = React.useMemo(() => {
    if (!selectedMember || totalMemberVerified <= 0) {
      return 0;
    }
    return Math.round(
      (Math.max(0, selectedMember.verifiedTotal) / totalMemberVerified) * 100
    );
  }, [selectedMember, totalMemberVerified]);

  const selectedMemberStats = React.useMemo(() => {
    if (!selectedMember) {
      return null;
    }
    return computeContributionBadges({
      entries: selectedMemberEntries,
      isOwnerOfAnyGoal: selectedMember.role === "OWNER",
    });
  }, [selectedMember, selectedMemberEntries]);

  const openSettingsDialog = () => {
    setEditName(goal.name);
    setEditDesc(goal.description ?? "");
    setEditTarget(Number(goal.target_amount));
    setEditCategory(dream.id);
    setEditCover(resolveGoalCover(goal.cover_image, goal.category));
    setEditBankBin(goal.bank_bin ?? "");
    setEditBankNo(goal.bank_account_no ?? "");
    setEditBankName(goal.bank_account_name ?? "");
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsError(null);

    const bankInfo = findBankByBin(editBankBin);
    const result = await updateGoalSettingsAction({
      goalId: goal.id,
      name: editName,
      description: editDesc,
      targetAmount: editTarget,
      category: editCategory,
      coverImage: editCover,
      bankBin: editBankBin || undefined,
      bankName: bankInfo?.name,
      bankAccountNo: editBankNo || undefined,
      bankAccountName: editBankName || undefined,
    });

    setSavingSettings(false);

    if (result.status === "error") {
      const firstErr = result.fieldErrors
        ? Object.values(result.fieldErrors)[0]
        : undefined;
      const msg = firstErr ?? result.message ?? "Không lưu được cài đặt.";
      setSettingsError(msg);
      toast.error(msg);
      return;
    }

    setSettingsOpen(false);
    toast.success("Đã lưu cài đặt quỹ!");
    router.refresh();
  };

  const handleToggleArchive = async () => {
    setStatusUpdating(true);
    const nextStatus = isArchived ? "ACTIVE" : "ARCHIVED";
    const result = await updateGoalStatusAction({
      goalId: goal.id,
      status: nextStatus,
    });
    setStatusUpdating(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không thể đổi trạng thái quỹ.");
      return;
    }

    setSettingsOpen(false);
    toast.success(
      nextStatus === "ARCHIVED"
        ? "Đã chuyển quỹ vào mục Đã lưu trữ."
        : "Đã mở lại quỹ!"
    );
    router.refresh();
  };

  const handleDeleteGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingGoal(true);
    const result = await deleteGoalAction({
      goalId: goal.id,
      confirmName: confirmDeleteName,
    });
    setDeletingGoal(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không thể xóa quỹ.");
      return;
    }

    toast.success("Đã xóa vĩnh viễn quỹ.");
    router.push("/dashboard");
    router.refresh();
  };

  const handleLeaveGoal = async () => {
    setLeavingGoal(true);
    const result = await leaveGoalAction({ goalId: goal.id });
    setLeavingGoal(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không thể rời khỏi quỹ.");
      return;
    }

    toast.success("Bạn đã rời khỏi quỹ.");
    router.push("/dashboard");
    router.refresh();
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) {
      return;
    }
    setRemovingMember(true);
    const result = await removeMemberAction({
      goalId: goal.id,
      targetUserId: removeTarget.userId,
    });
    setRemovingMember(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không thể gỡ thành viên.");
      return;
    }

    setRemoveTarget(null);
    toast.success(`Đã gỡ ${removeTarget.fullName} khỏi quỹ.`);
    router.refresh();
  };

  const handleCopyInviteLink = async () => {
    await copyText(inviteLink);
    setCopiedLink(true);
    toast.success("Đã sao chép link mời 1 chạm!");
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleShareInviteLink = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Mời vào quỹ ${goal.name} trên CoNest`,
          text: `Bấm vào link để cùng tham gia quỹ "${goal.name}" nhé:`,
          url: inviteLink,
        });
        return;
      } catch {
        // Người dùng bấm hủy chia sẻ
        return;
      }
    }
    await handleCopyInviteLink();
  };

  const handleCopyInviteCode = async () => {
    await copyText(goal.invite_code);
    setCopiedCode(true);
    toast.success("Đã sao chép mã mời!");
    window.setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyAccountNo = async () => {
    if (!goal.bank_account_no) {
      return;
    }
    await copyText(goal.bank_account_no);
    toast.success("Đã sao chép số tài khoản!");
  };

  const handleCopyTransferContent = async () => {
    await copyText(transferContent);
    toast.success("Đã sao chép nội dung chuyển khoản!");
  };

  const handleSaveQrImage = async () => {
    if (!vietQrUrl) {
      return;
    }
    setSavingQr(true);
    try {
      const response = await fetch(vietQrUrl);
      if (!response.ok) {
        throw new Error("Không tải được ảnh QR");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vietqr-conest-${goal.bank_account_no ?? "quy"}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Đã lưu ảnh mã QR!");
    } catch {
      window.open(vietQrUrl, "_blank", "noopener,noreferrer");
      toast.info("Đã mở ảnh QR ở tab mới để bạn nhấn giữ lưu ảnh.");
    } finally {
      setSavingQr(false);
    }
  };

  const openBankDialog = () => {
    setBankBin(goal.bank_bin ?? "");
    setBankAccountNo(goal.bank_account_no ?? "");
    setBankAccountName(goal.bank_account_name ?? "");
    setBankError(null);
    setBankDialogOpen(true);
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    setBankError(null);

    const bankInfo = findBankByBin(bankBin);
    const result = await updateGoalBankAction({
      goalId: goal.id,
      bankBin,
      bankName: bankInfo?.name ?? "",
      bankAccountNo,
      bankAccountName,
    });

    setSavingBank(false);

    if (result.status === "error") {
      const firstErr = result.fieldErrors
        ? Object.values(result.fieldErrors)[0]
        : undefined;
      const msg = firstErr ?? result.message ?? "Chưa lưu được tài khoản.";
      setBankError(msg);
      toast.error(msg);
      return;
    }

    setBankDialogOpen(false);
    toast.success("Đã cập nhật tài khoản nhận quỹ!");
    router.refresh();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setReceiptFile(null);
      return;
    }
    if (!ALLOWED_RECEIPT_MIME_TYPES[file.type]) {
      setContributeError("Chỉ chọn được tệp ảnh (JPG, PNG, WEBP, GIF, HEIC).");
      e.target.value = "";
      setReceiptFile(null);
      return;
    }
    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
      setContributeError("Ảnh lớn hơn 5 MB. Vui lòng chọn ảnh nhẹ hơn.");
      e.target.value = "";
      setReceiptFile(null);
      return;
    }
    setContributeError(null);
    setReceiptFile(file);
  };

  const handleSubmitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setContributeError(null);

    let uploadedPath: string | null = null;
    const needsReceipt = recordMode !== "INTEREST";
    const supabase = needsReceipt && receiptFile ? createClient() : null;

    try {
      if (needsReceipt && receiptFile && supabase) {
        const ext = ALLOWED_RECEIPT_MIME_TYPES[receiptFile.type] ?? "jpg";
        const filePath = `${goal.id}/${currentUserId}/${crypto.randomUUID()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(filePath, receiptFile, {
            contentType: receiptFile.type,
            upsert: false,
          });

        if (uploadError) {
          setContributeError(`Chưa tải được ảnh: ${uploadError.message}`);
          setSubmitting(false);
          return;
        }
        uploadedPath = filePath;
      }

      if (!submitKeyRef.current) {
        submitKeyRef.current = crypto.randomUUID();
      }

      const result =
        recordMode === "CONTRIBUTION"
          ? await createLedgerEntryAction({
              goalId: goal.id,
              amount,
              type: "DEPOSIT",
              transactionDate: txDate,
              note,
              receiptPath: uploadedPath,
              idempotencyKey: submitKeyRef.current,
            })
          : await createSpecialEntryAction({
              goalId: goal.id,
              entryType: recordMode,
              amount,
              transactionDate: txDate,
              note,
              receiptPath: recordMode === "EXPENSE" ? uploadedPath : null,
              idempotencyKey: submitKeyRef.current,
            });

      if (result.status === "error") {
        if (
          uploadedPath &&
          supabase &&
          !result.message?.includes("chống gửi trùng")
        ) {
          await supabase.storage.from("receipts").remove([uploadedPath]);
        }
        const msg = result.message ?? "Chưa gửi được. Vui lòng thử lại.";
        setContributeError(msg);
        toast.error(msg);
        setSubmitting(false);
        return;
      }

      // Kiểm tra nếu khoản lãi vừa ghi giúp vượt cột mốc mới
      let crossedMilestone: GoalMilestoneRow | undefined;
      if (recordMode === "INTEREST") {
        const nextBalance = verifiedBalance + Math.abs(amount);
        crossedMilestone = sortedMilestones.find(
          (m) =>
            verifiedBalance < Number(m.target_amount) &&
            nextBalance >= Number(m.target_amount)
        );
        if (crossedMilestone) {
          void fireCelebrationConfetti(true);
        }
      }

      const daysSaved =
        recordMode === "CONTRIBUTION"
          ? estimateDaysSaved(Math.abs(amount), monthlyForecast.avgMonthlyPace)
          : null;
      const daysSavedSuffix =
        daysSaved && !hideAmounts
          ? ` Khoản này đưa cả nhà tiến gần đích sớm hơn khoảng ~${daysSaved} ngày.`
          : daysSaved
            ? " Khoản này đưa cả nhà tiến gần đích hơn rồi!"
            : "";

      submitKeyRef.current = null;
      setContributeOpen(false);
      setAmount(0);
      setDebouncedQrAmount(0);
      setNote("");
      setReceiptFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      const okMsg =
        crossedMilestone
          ? `Đã ghi nhận lãi tiết kiệm & chúc mừng vượt mốc "${crossedMilestone.title}"!`
          : `${result.message ?? "Đã gửi! Chờ Trưởng quỹ xác nhận đã nhận tiền."}${daysSavedSuffix}`;
      setBanner({ type: "success", message: okMsg });
      toast.success(okMsg);
      router.refresh();
    } catch (err) {
      if (uploadedPath && supabase) {
        await supabase.storage.from("receipts").remove([uploadedPath]);
      }
      setContributeError(
        err instanceof Error ? err.message : "Đã có lỗi xảy ra."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const openAddMilestone = () => {
    setEditingMilestoneId(null);
    setMilestoneTitle("");
    setMilestoneTarget(0);
    setMilestoneDialogOpen(true);
  };

  const openEditMilestone = (m: GoalMilestoneRow) => {
    setEditingMilestoneId(m.id);
    setMilestoneTitle(m.title);
    setMilestoneTarget(Number(m.target_amount));
    setMilestoneDialogOpen(true);
  };

  const handleSaveMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMilestone(true);
    const result = await saveMilestoneAction({
      id: editingMilestoneId ?? undefined,
      goalId: goal.id,
      title: milestoneTitle,
      targetAmount: milestoneTarget,
      sortOrder: editingMilestoneId ? undefined : sortedMilestones.length + 1,
    });
    setSavingMilestone(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Chưa lưu được cột mốc.");
      return;
    }

    setMilestoneDialogOpen(false);
    toast.success(result.message ?? "Đã lưu cột mốc!");
    router.refresh();
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    setDeletingMilestoneId(milestoneId);
    const result = await deleteMilestoneAction({
      goalId: goal.id,
      milestoneId,
    });
    setDeletingMilestoneId(null);

    if (result.status === "error") {
      toast.error(result.message ?? "Chưa xóa được cột mốc.");
      return;
    }
    toast.success("Đã xóa cột mốc.");
    router.refresh();
  };

  const handleSeedMilestones = async () => {
    setSeedingMilestones(true);
    const result = await seedDefaultMilestonesAction({ goalId: goal.id });
    setSeedingMilestones(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không tạo được cột mốc mẫu.");
      return;
    }
    toast.success("Đã tạo nhanh 4 cột mốc hành trình!");
    router.refresh();
  };

  const handleDownloadIcs = () => {
    const goalUrl = origin ? `${origin}/goals/${goal.id}` : `/goals/${goal.id}`;
    const icsContent = buildMonthlyReminderIcs({
      goalId: goal.id,
      goalName: goal.name,
      goalUrl,
      reminderDay,
    });
    const blob = new Blob([icsContent], {
      type: "text/calendar;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `conest-nhac-gop-${slugifyVietnamese(goal.name)}.ics`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Đã tải lịch nhắc (.ics)! Mở tệp để lưu vào lịch máy.");
  };

  const handleSaveReminderDay = async () => {
    setSavingReminderDay(true);
    const result = await updateReminderDayAction({
      goalId: goal.id,
      reminderDay,
    });
    setSavingReminderDay(false);

    if (result.status === "error") {
      toast.error(result.message ?? "Không lưu được ngày nhắc.");
      return;
    }
    toast.success(result.message ?? "Đã lưu ngày nhắc mặc định.");
    router.refresh();
  };

  const handleSaveMyTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTarget(true);
    setTargetError(null);

    const result = await saveSimpleMonthlyTargetAction({
      goalId: goal.id,
      monthlyAmount: myMonthlyDraft,
    });

    setSavingTarget(false);

    if (result.status === "error") {
      const msg = result.message ?? "Chưa lưu được mức góp.";
      setTargetError(msg);
      toast.error(msg);
      return;
    }

    setEditTargetOpen(false);
    const okMsg = "Đã cập nhật mức góp dự kiến mỗi tháng của bạn.";
    setBanner({ type: "success", message: okMsg });
    toast.success(okMsg);
    router.refresh();
  };

  const handleConfirm = async (
    entryId: string,
    decision: "VERIFIED" | "REJECTED"
  ) => {
    const targetEntry = entries.find((e) => e.id === entryId);
    setReviewingId(entryId);
    setBanner(null);

    const result = await reviewLedgerEntryAction({
      goalId: goal.id,
      entryId,
      decision,
    });

    setReviewingId(null);

    if (result.status === "error") {
      const msg = result.message ?? "Không thể cập nhật trạng thái.";
      setBanner({ type: "error", message: msg });
      toast.error(msg);
      return;
    }

    let okMsg =
      decision === "VERIFIED"
        ? "Đã xác nhận nhận được tiền!"
        : "Đã từ chối khoản này.";

    if (decision === "VERIFIED") {
      const kind = targetEntry ? resolveEntryType(targetEntry) : "CONTRIBUTION";
      const delta = targetEntry
        ? kind === "EXPENSE"
          ? -Math.abs(targetEntry.amount)
          : kind === "INTEREST"
            ? Math.abs(targetEntry.amount)
            : targetEntry.amount
        : 0;
      const nextBalance = verifiedBalance + delta;
      const crossedMilestone = sortedMilestones.find(
        (m) =>
          verifiedBalance < Number(m.target_amount) &&
          nextBalance >= Number(m.target_amount)
      );
      if (crossedMilestone) {
        okMsg = `Đã xác nhận & chúc mừng cả nhà vừa vượt cột mốc "${crossedMilestone.title}"!`;
        void fireCelebrationConfetti(true);
      } else {
        const daysSaved =
          kind === "CONTRIBUTION"
            ? estimateDaysSaved(
                Math.abs(targetEntry?.amount ?? 0),
                monthlyForecast.avgMonthlyPace
              )
            : null;
        if (daysSaved && !hideAmounts) {
          okMsg = `Đã xác nhận! Khoản này đưa cả nhà tiến gần đích sớm hơn khoảng ~${daysSaved} ngày.`;
        } else if (daysSaved) {
          okMsg = "Đã xác nhận! Khoản này đưa cả nhà tiến gần đích hơn rồi.";
        }
        void fireCelebrationConfetti(false);
      }
    }

    setBanner({ type: "success", message: okMsg });
    toast.success(okMsg);
    router.refresh();
  };

  const handleRoleChange = async (
    targetUserId: string,
    role: "TREASURER" | "MEMBER" | "VIEWER"
  ) => {
    setUpdatingRoleUserId(targetUserId);
    setBanner(null);

    const result = await updateMemberRoleAction({
      goalId: goal.id,
      targetUserId,
      role,
    });

    setUpdatingRoleUserId(null);

    if (result.status === "error") {
      const msg = result.message ?? "Không đổi được quyền.";
      setBanner({ type: "error", message: msg });
      toast.error(msg);
      return;
    }

    setBanner({ type: "success", message: "Đã cập nhật vai trò thành viên." });
    toast.success("Đã cập nhật vai trò thành viên.");
    router.refresh();
  };

  const handleExportCsv = () => {
    if (filteredEntries.length === 0) {
      return;
    }
    const csvContent = buildLedgerCsv(filteredEntries, memberNames);
    const filename = buildExportFilename(goal.name, toISODateLocal(new Date()));
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Đã xuất file Excel (.csv)!");
  };

  const handleOpenReceipt = async (receiptPath: string) => {
    setReceiptModalOpen(true);
    setReceiptLoading(true);
    setReceiptSignedUrl(null);
    setReceiptError(null);

    const result = await getReceiptSignedUrlAction({
      goalId: goal.id,
      receiptPath,
    });

    setReceiptLoading(false);

    if (result.status === "error" || !result.data?.signedUrl) {
      const msg = result.message ?? "Chưa mở được ảnh chuyển khoản.";
      setReceiptError(msg);
      toast.error(msg);
      return;
    }

    setReceiptSignedUrl(result.data.signedUrl);
  };

  const statusPillOptions: Array<{
    value: "ALL" | LedgerEntryStatus;
    label: string;
  }> = [
    { value: "ALL", label: "Tất cả" },
    { value: "PENDING", label: `Chờ xác nhận (${pendingCount})` },
    { value: "VERIFIED", label: "Đã xác nhận" },
    ...(rejectedCount > 0
      ? [{ value: "REJECTED" as const, label: `Đã từ chối (${rejectedCount})` }]
      : []),
  ];

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* BANNER ẢNH BÌA BIÊN TẬP + SỐ DƯ TRUNG TÂM */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card">
        <GoalCoverBanner
          coverImage={goal.cover_image}
          category={goal.category}
          alt={goal.name}
          className="h-48 sm:h-64"
        >
          {/* Nhãn gọn góc trên trái & nút Cài đặt góc trên phải */}
          <div className="absolute top-3.5 left-4 right-4 sm:left-6 sm:right-6 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#111110]/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#FAF8F4]/95 backdrop-blur-xs">
              {dream.shortLabel}
              <span aria-hidden="true" className="opacity-50">·</span>
              {ROLE_LABELS[currentUserRole]}
              {isArchived && (
                <>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  Đã lưu trữ
                </>
              )}
            </span>

            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={openSettingsDialog}
              className="hidden sm:inline-flex h-9 rounded-xl border border-white/15 bg-[#111110]/55 hover:bg-[#111110]/75 text-[#FAF8F4] font-medium backdrop-blur-xs px-3"
              aria-label="Cài đặt quỹ"
            >
              <Settings className="size-4" />
              <span>Cài đặt quỹ</span>
            </Button>
          </div>

          {/* Tên quỹ biên tập ở đáy ảnh */}
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-5 sm:left-6 sm:right-6 space-y-1">
            <h1 className="font-display text-2xl sm:text-4xl font-semibold tracking-[-0.02em] text-[#FAF8F4] leading-tight">
              {goal.name}
            </h1>
            {goal.description && (
              <p className="text-xs sm:text-sm text-[#FAF8F4]/80 line-clamp-1">
                {goal.description}
              </p>
            )}
          </div>
        </GoalCoverBanner>

        {/* Khối số dư trung tâm, thanh tiến độ điểm mốc vàng đồng & hàng nút thao tác */}
        <div className="p-4 sm:p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 tabular-nums">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground mb-1">
                  Số dư quỹ hiện tại
                </p>
                <p className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-foreground leading-none">
                  <AnimatedMoney amount={verifiedBalance} />
                </p>
              </div>

              <div className="text-right shrink-0">
                <p className="font-display text-xl sm:text-2xl font-semibold text-primary leading-none">
                  {progressPercent.toLocaleString("vi-VN")}%
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Mục tiêu <Money amount={targetAmount} />
                </p>
              </div>
            </div>

            {/* Thanh tiến độ mảnh màu --primary kèm chấm mốc vàng đồng */}
            <div className="relative py-1">
              <div className="h-[4px] w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-500"
                  style={{ width: `${clampedPercent}%` }}
                />
              </div>
              {targetAmount > 0 &&
                sortedMilestones.map((m) => {
                  const pos = Math.min(
                    98,
                    Math.max(2, (Number(m.target_amount) / targetAmount) * 100)
                  );
                  const reached = verifiedBalance >= Number(m.target_amount);
                  return (
                    <span
                      key={m.id}
                      title={m.title}
                      aria-hidden="true"
                      style={{ left: `${pos}%` }}
                      className={cn(
                        "absolute top-1/2 -translate-x-1/2 -translate-y-1/2 size-2 rounded-full ring-2 ring-card transition-colors",
                        reached ? "bg-accent-gold" : "bg-accent-gold/50"
                      )}
                    />
                  );
                })}
            </div>

            {(financials.totalInterest > 0 || financials.totalExpense > 0) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium tabular-nums">
                {financials.totalInterest > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-[#8A6325] dark:text-accent-gold">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-accent-gold"
                    />
                    <Money
                      amount={financials.totalInterest}
                      prefix="+"
                      suffix=" tiền lãi"
                    />
                  </span>
                )}
                {financials.totalExpense > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-destructive">
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-destructive"
                    />
                    <Money
                      amount={financials.totalExpense}
                      prefix="-"
                      suffix=" đã giải ngân"
                    />
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 text-xs sm:text-sm text-muted-foreground">
            <CalendarClock className="size-4 text-accent-gold shrink-0 mt-0.5" />
            {monthsRemaining === 0 ? (
              <span className="font-semibold text-primary">
                Chúc mừng cả nhà đã đạt đủ mục tiêu!
              </span>
            ) : monthsRemaining !== null ? (
              <span>
                Dự kiến còn khoảng{" "}
                <strong className="font-semibold text-foreground">
                  {formatSimpleDuration(monthsRemaining)}
                </strong>{" "}
                <span className="tabular-nums">
                  (cả nhà góp <Money amount={totalMonthlyTarget} suffix="/tháng" />)
                </span>
              </span>
            ) : (
              <span>
                Nhập mức góp dự kiến mỗi tháng ở mục Thành viên để ước tính ngày
                hoàn thành.
              </span>
            )}
          </div>

          {/* Mobile: 1 nút chính Góp quỹ / VietQR + nút Tiện ích ••• mở Bottom Sheet */}
          <div className="flex sm:hidden items-center gap-2.5">
            {canRecord ? (
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  setRecordMode("CONTRIBUTION");
                  setContributeError(null);
                  setQrError(false);
                  setContributeOpen(true);
                }}
                className="flex-1 h-12 px-4 text-sm font-semibold rounded-xl"
              >
                <Plus className="size-4" />
                Góp quỹ / VietQR
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                onClick={() => setInviteOpen(true)}
                className="flex-1 h-12 px-4 text-sm font-semibold rounded-xl"
              >
                <UserPlus className="size-4" />
                Mời người nhà
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="lg"
              aria-label="Tiện ích khác của quỹ"
              onClick={() => setMoreSheetOpen(true)}
              className="h-12 shrink-0 rounded-xl border-border bg-card px-3.5 text-sm font-medium text-foreground"
            >
              <span>Tiện ích</span>
              <MoreHorizontal className="size-4 text-muted-foreground" />
            </Button>
          </div>

          {/* Desktop: Hàng nút thao tác thoáng gọn */}
          <div className="hidden sm:flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border/70">
            <div className="flex items-center gap-2.5">
              {canRecord && (
                <Button
                  type="button"
                  size="lg"
                  onClick={() => {
                    setRecordMode("CONTRIBUTION");
                    setContributeError(null);
                    setQrError(false);
                    setContributeOpen(true);
                  }}
                  className="h-11 px-5 text-sm font-semibold rounded-xl"
                >
                  <Plus className="size-4" />
                  Góp quỹ / VietQR
                </Button>
              )}
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => setInviteOpen(true)}
                className="h-11 px-4 text-sm font-medium rounded-xl border-border bg-card"
              >
                <UserPlus className="size-4" />
                Mời người nhà
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSummaryOpen(true)}
                className="h-9 rounded-xl border-border bg-card text-xs font-medium px-3"
              >
                <ImageIcon className="size-3.5 text-primary" />
                Ảnh báo cáo tháng
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setReminderDay(
                    Math.max(1, Math.min(28, Number(goal.reminder_day) || 5))
                  );
                  setReminderOpen(true);
                }}
                className="h-9 rounded-xl border-border bg-card text-xs font-medium px-3"
              >
                <CalendarPlus className="size-3.5 text-accent-gold" />
                Nhắc lịch
              </Button>
            </div>
          </div>
        </div>
      </section>

      {banner && (
        <div
          className={cn(
            "rounded-xl border p-3.5 text-sm font-medium flex items-start justify-between gap-2",
            banner.type === "success"
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <span className="flex items-start gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
            )}
            {banner.message}
          </span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Đóng thông báo"
            className="opacity-70 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Mobile: 3 tab chuyển mục kiểu gạch chân biên tập mảnh */}
      <div
        role="tablist"
        aria-label="Chuyển mục trong quỹ"
        className="md:hidden grid grid-cols-3 border-b border-border"
      >
        {(
          [
            { id: "overview", label: "Tổng quan" },
            { id: "history", label: "Lịch sử", badge: pendingCount },
            { id: "members", label: `Thành viên (${members.length})` },
          ] as const
        ).map((tab) => {
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobileTab(tab.id)}
              className={cn(
                "relative min-h-[44px] px-2 py-2.5 text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5",
                active
                  ? "text-primary font-semibold"
                  : "text-muted-foreground font-medium hover:text-foreground"
              )}
            >
              <span className="truncate">{tab.label}</span>
              {"badge" in tab && tab.badge > 0 && (
                <span className="inline-flex min-w-[18px] h-[18px] items-center justify-center rounded-md border border-accent-gold/55 bg-accent-gold/15 px-1 text-[10px] font-semibold text-[#8A6325] dark:text-accent-gold tabular-nums">
                  {tab.badge}
                </span>
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-3 -bottom-px h-[2px] rounded-full transition-all duration-200",
                  active
                    ? "bg-accent-gold opacity-100 scale-x-100"
                    : "bg-transparent opacity-0 scale-x-50"
                )}
              />
            </button>
          );
        })}
      </div>

      {/* NHÓM TỔNG QUAN (Mobile chỉ hiện ở tab Tổng quan; Desktop luôn hiện) */}
      <div
        className={cn(
          "space-y-5",
          mobileTab !== "overview" && "hidden md:block"
        )}
      >
      <SavingsInsight
        context="goal"
        seed={goal.id}
        goalName={goal.name}
        category={goal.category}
        progressPercent={progressPercent}
        remainingAmount={Math.max(0, targetAmount - verifiedBalance)}
        reminderDay={goal.reminder_day}
        hasContributedThisMonth={hasContributedThisMonth}
        streak={goalMonthlyStreak}
      />

      {/* THẺ GỌN: TÀI KHOẢN GIỮ QUỸ GIA ĐÌNH */}
      <Card className="rounded-2xl">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-primary">
              <Landmark className="size-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Tài khoản giữ quỹ gia đình
              </p>
              {hasBankAccount ? (
                <div className="space-y-0.5 text-sm">
                  <p className="text-foreground font-semibold">
                    {goal.bank_name}{" "}
                    <span className="text-muted-foreground font-normal">·</span>{" "}
                    <span className="font-mono font-bold tracking-wide text-primary tabular-nums">
                      {goal.bank_account_no}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground uppercase font-medium">
                    Chủ TK: {goal.bank_account_name}
                  </p>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Chưa gắn tài khoản ngân hàng. Gắn tài khoản để tự động tạo mã
                  VietQR miễn phí khi cả nhà đóng góp.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasBankAccount && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyAccountNo}
                className="h-9 rounded-xl bg-card text-xs sm:text-sm font-medium"
              >
                <Copy className="size-3.5" />
                Copy STK
              </Button>
            )}
            {canConfirm && (
              <Button
                type="button"
                variant={hasBankAccount ? "secondary" : "default"}
                size="sm"
                onClick={openBankDialog}
                className="h-9 rounded-xl text-xs sm:text-sm font-medium"
              >
                <QrCode className="size-3.5" />
                Cập nhật tài khoản nhận quỹ
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* CỘT MỐC HÀNH TRÌNH */}
      <Card className="rounded-2xl">
        <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <CardTitle className="text-lg sm:text-xl flex items-center gap-2">
            <Flag className="size-4 text-accent-gold" />
            Cột mốc hành trình
          </CardTitle>

          {canConfirm && (
            <div className="flex flex-wrap items-center gap-2">
              {sortedMilestones.length === 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={seedingMilestones}
                  onClick={handleSeedMilestones}
                  className="h-8 rounded-xl text-xs font-medium"
                >
                  {seedingMilestones ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5 text-accent-gold" />
                  )}
                  Tạo nhanh 4 mốc mẫu
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={openAddMilestone}
                className="h-8 rounded-xl bg-card text-xs font-medium"
              >
                <Plus className="size-3.5" />
                Thêm cột mốc
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {sortedMilestones.length === 0 ? (
            <p className="text-sm text-muted-foreground py-3">
              {canConfirm
                ? 'Chia nhỏ mục tiêu giúp cả nhà có thêm động lực. Bấm "Tạo nhanh 4 mốc mẫu" để bắt đầu ngay.'
                : "Trưởng quỹ chưa thiết lập các cột mốc hành trình."}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {sortedMilestones.map((m, idx) => {
                const target = Number(m.target_amount);
                const reached = verifiedBalance >= target;
                const isNext = idx === nextMilestoneIndex;
                const remaining = Math.max(0, target - verifiedBalance);

                return (
                  <div
                    key={m.id}
                    className={cn(
                      "rounded-xl border p-3.5 space-y-2.5 transition-colors relative",
                      reached
                        ? "border-accent-gold/55 bg-accent-gold/[0.06]"
                        : isNext
                          ? "border-primary/45 bg-card"
                          : "border-border bg-muted/35"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                            reached
                              ? "bg-accent-gold text-[#111110]"
                              : isNext
                                ? "border border-primary/40 bg-primary/10 text-primary"
                                : "border border-border bg-card text-muted-foreground"
                          )}
                        >
                          {reached ? <Check className="size-3.5 stroke-[2.5]" /> : idx + 1}
                        </span>
                        <p className="text-sm font-semibold text-foreground truncate">
                          {m.title}
                        </p>
                      </div>

                      {canConfirm && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditMilestone(m)}
                            aria-label={`Sửa cột mốc ${m.title}`}
                            className="p-1 text-muted-foreground hover:text-foreground rounded-md hover:bg-muted"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingMilestoneId === m.id}
                            onClick={() => handleDeleteMilestone(m.id)}
                            aria-label={`Xóa cột mốc ${m.title}`}
                            className="p-1 text-muted-foreground hover:text-destructive rounded-md hover:bg-muted disabled:opacity-50"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-0.5 tabular-nums">
                      <p className="font-display text-base font-semibold text-foreground">
                        <Money amount={target} />
                      </p>
                      {reached ? (
                        <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#8A6325] dark:text-accent-gold">
                          Đã đạt cột mốc
                        </p>
                      ) : isNext ? (
                        <p className="text-xs font-medium text-primary">
                          Còn thiếu <Money amount={remaining} />
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Chặng tiếp theo
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* BIỂU ĐỒ TĂNG TRƯỞNG 6 THÁNG & DỰ BÁO THÔNG MINH */}
      <MonthlyChart forecast={monthlyForecast} />
      </div>

      {/* PHẦN 2: THỐNG KÊ TỪNG THÀNH VIÊN */}
      <section
        className={cn(
          "space-y-3",
          mobileTab !== "members" && "hidden md:block"
        )}
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-[-0.015em] text-foreground">
            Từng người trong nhà ({members.length})
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Bấm vào tên ai đó để xem lịch sử đóng góp riêng của người đó.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {members.map((member) => {
            const isMe = member.userId === currentUserId;
            const share =
              totalMemberVerified > 0
                ? Math.round(
                    (Math.max(0, member.verifiedTotal) / totalMemberVerified) *
                      100
                  )
                : 0;
            const canManageMember =
              isOwner && !isMe && member.role !== "OWNER";

            return (
              <Card
                key={member.userId}
                className="rounded-2xl flex flex-col justify-between"
              >
                <CardContent className="p-4 sm:p-5 space-y-4">
                  <button
                    type="button"
                    onClick={() => setSelectedMember(member)}
                    className="w-full text-left flex items-center justify-between gap-2 group focus:outline-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar
                        userId={member.userId}
                        name={member.fullName}
                        avatarUrl={member.avatarUrl}
                        size="lg"
                      />
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-base text-foreground group-hover:text-primary transition-colors truncate">
                          {member.fullName}
                          {isMe ? " (Bạn)" : ""}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {member.nickname && (
                            <Badge variant="gold">
                              {member.nickname}
                            </Badge>
                          )}
                          <Badge
                            variant={
                              member.role === "OWNER" ? "primary" : "default"
                            }
                          >
                            {ROLE_LABELS[member.role]}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  <div className="space-y-1.5 tabular-nums">
                    <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">
                      Tổng tiền đã góp
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-display text-xl font-semibold text-primary">
                        <Money amount={member.verifiedTotal} />
                      </span>
                      <span className="text-xs font-semibold text-muted-foreground">
                        {share}%
                      </span>
                    </div>
                    <div className="h-[3px] w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{
                          width: `${Math.max(0, Math.min(100, share))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl bg-muted/45 border border-border/80 px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">
                        Dự kiến góp mỗi tháng
                      </p>
                      <p className="text-sm font-semibold text-foreground tabular-nums">
                        {member.monthlyTarget > 0 ? (
                          <Money amount={member.monthlyTarget} />
                        ) : (
                          "Chưa đặt"
                        )}
                      </p>
                    </div>
                    {isMe && canRecord && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMyMonthlyDraft(member.monthlyTarget);
                          setTargetError(null);
                          setEditTargetOpen(true);
                        }}
                        className="h-8 text-xs font-medium bg-card shrink-0"
                      >
                        <Pencil className="size-3.5" />
                        Sửa
                      </Button>
                    )}
                  </div>

                  {canManageMember && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70">
                      <span className="text-xs text-muted-foreground">
                        Quyền hạn
                      </span>
                      <div className="flex items-center gap-1.5">
                        {updatingRoleUserId === member.userId ? (
                          <Loader2 className="size-4 animate-spin text-primary" />
                        ) : (
                          <select
                            aria-label={`Đổi quyền của ${member.fullName}`}
                            value={member.role}
                            onChange={(e) =>
                              handleRoleChange(
                                member.userId,
                                e.target.value as
                                  | "TREASURER"
                                  | "MEMBER"
                                  | "VIEWER"
                              )
                            }
                            className="h-8 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground"
                          >
                            <option value="TREASURER">Thủ quỹ</option>
                            <option value="MEMBER">Thành viên</option>
                            <option value="VIEWER">Chỉ xem (ba mẹ)</option>
                          </select>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          title={`Gỡ ${member.fullName} khỏi quỹ`}
                          aria-label={`Gỡ ${member.fullName} khỏi quỹ`}
                          onClick={() => setRemoveTarget(member)}
                          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        >
                          <UserMinus className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* PHẦN 3: LỊCH SỬ GIAO DỊCH KIỂU SAO KÊ PRIVATE BANKING */}
      <Card
        id="history-section"
        className={cn(
          "rounded-2xl pb-0",
          mobileTab !== "history" && "hidden md:block"
        )}
      >
        <CardHeader className="pb-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-lg sm:text-xl">
              Lịch sử đóng góp chung
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              {filteredEntries.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExportCsv}
                  className="h-9 rounded-xl bg-card text-xs sm:text-sm font-medium"
                >
                  <Download className="size-3.5" />
                  Xuất Excel (.csv)
                </Button>
              )}

              <select
                aria-label="Lọc theo tên thành viên"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="h-9 rounded-xl border border-border bg-card px-3 text-xs sm:text-sm font-medium text-foreground sm:w-52"
              >
                <option value="ALL">Tất cả mọi người</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:flex-wrap sm:overflow-visible">
            {statusPillOptions.map((pill) => (
              <button
                key={pill.value}
                type="button"
                onClick={() => setStatusFilter(pill.value)}
                className={cn(
                  "h-9 sm:h-8 shrink-0 rounded-lg border px-3 text-xs font-medium transition-colors tabular-nums",
                  statusFilter === pill.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: "ALL", label: "Mọi loại" },
                { value: "CONTRIBUTION", label: "Đóng góp" },
                { value: "INTEREST", label: "Lãi tiết kiệm" },
                { value: "EXPENSE", label: "Giải ngân" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTypeFilter(opt.value)}
                className={cn(
                  "h-7 rounded-md border px-2.5 text-[11px] font-medium transition-colors",
                  typeFilter === opt.value
                    ? opt.value === "INTEREST"
                      ? "border-accent-gold/60 bg-accent-gold/12 text-[#8A6325] dark:text-accent-gold"
                      : opt.value === "EXPENSE"
                        ? "border-destructive/40 bg-destructive/10 text-destructive"
                        : "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/80 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="px-0">
          {filteredEntries.length === 0 ? (
            <p className="py-12 px-4 text-center text-sm text-muted-foreground border-t border-border/70">
              Chưa có khoản nào phù hợp với bộ lọc hiện tại.
            </p>
          ) : (
            <div className="divide-y divide-border/70 border-t border-border/70">
              {filteredEntries.map((entry) => {
                const authorName = memberNames[entry.user_id] ?? "Thành viên";
                const isBusy = reviewingId === entry.id;
                const entryKind = resolveEntryType(entry);
                const absAmount = Math.abs(entry.amount);
                const isExpense = entryKind === "EXPENSE";
                const isInterest = entryKind === "INTEREST";
                const isPositive = !isExpense && entry.amount >= 0;

                return (
                  <div
                    key={entry.id}
                    className="px-4 sm:px-5 py-3.5 sm:py-4 transition-colors hover:bg-muted/30 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <UserAvatar
                          userId={entry.user_id}
                          name={authorName}
                          avatarUrl={memberAvatars[entry.user_id] ?? null}
                          size="sm"
                          className="mt-0.5 shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-semibold text-sm text-foreground">
                              {authorName}
                            </span>
                            {isInterest && (
                              <Badge variant="gold">
                                {ENTRY_TYPE_LABELS[entryKind]}
                              </Badge>
                            )}
                            {isExpense && (
                              <Badge variant="destructive">
                                {ENTRY_TYPE_LABELS[entryKind]}
                              </Badge>
                            )}
                            {entry.status === "PENDING" && (
                              <Badge variant="gold">
                                {LEDGER_STATUS_LABELS[entry.status]}
                              </Badge>
                            )}
                            {entry.status === "REJECTED" && (
                              <Badge variant="destructive">
                                {LEDGER_STATUS_LABELS[entry.status]}
                              </Badge>
                            )}
                          </div>
                          {entry.note && (
                            <p className="text-xs sm:text-sm text-foreground/80 leading-snug break-words">
                              {entry.note}
                            </p>
                          )}
                          <p className="text-[11px] sm:text-xs text-muted-foreground tabular-nums">
                            {formatDateVN(
                              String(entry.transaction_date).slice(0, 10)
                            )}
                            {entry.status === "VERIFIED" &&
                            entryKind === "CONTRIBUTION"
                              ? ` · ${LEDGER_STATUS_LABELS[entry.status]}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <p
                        className={cn(
                          "text-base sm:text-lg font-semibold tabular-nums shrink-0 text-right",
                          entry.status === "REJECTED"
                            ? "line-through text-muted-foreground"
                            : isExpense
                              ? "text-destructive"
                              : isInterest
                                ? "text-[#9A702D] dark:text-accent-gold"
                                : isPositive
                                  ? "text-primary"
                                  : "text-destructive"
                        )}
                      >
                        {isExpense ? (
                          <Money amount={absAmount} prefix="-" />
                        ) : isInterest ? (
                          <Money amount={absAmount} prefix="+" />
                        ) : (
                          <Money
                            amount={entry.amount}
                            prefix={entry.amount >= 0 ? "+" : ""}
                          />
                        )}
                      </p>
                    </div>

                    {/* Hàng cảm xúc gọn & thao tác ngay dưới nội dung */}
                    {(entry.status === "VERIFIED" ||
                      entry.receipt_url ||
                      (canConfirm && entry.status === "PENDING")) && (
                      <div className="pl-10 flex flex-wrap items-center gap-1.5">
                        {entry.status === "VERIFIED" &&
                          REACTION_OPTIONS.map((opt) => {
                            const matching = reactions.filter(
                              (r) =>
                                r.entry_id === entry.id && r.emoji === opt.emoji
                            );
                            const count = matching.length;
                            const reactedByMe = matching.some(
                              (r) => r.user_id === currentUserId
                            );
                            const tooltipNames = matching
                              .map(
                                (r) => memberNames[r.user_id] ?? "Thành viên"
                              )
                              .join(", ");

                            return (
                              <button
                                key={opt.emoji}
                                type="button"
                                onClick={() =>
                                  handleToggleReaction(entry.id, opt.emoji)
                                }
                                title={
                                  count > 0
                                    ? `${opt.label}: ${tooltipNames}`
                                    : opt.label
                                }
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors active:scale-95 tabular-nums",
                                  reactedByMe
                                    ? "border-accent-gold/55 bg-accent-gold/10 text-foreground"
                                    : "border-border/80 bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
                                )}
                              >
                                <span aria-hidden="true">{opt.icon}</span>
                                {count > 0 && <span>{count}</span>}
                              </button>
                            );
                          })}

                        {entry.receipt_url && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => handleOpenReceipt(entry.receipt_url!)}
                            className="h-7 rounded-md bg-card text-[11px] font-medium"
                          >
                            <FileImage className="size-3" />
                            Ảnh chuyển khoản
                          </Button>
                        )}

                        {canConfirm && entry.status === "PENDING" && (
                          <>
                            <Button
                              type="button"
                              size="xs"
                              disabled={isBusy}
                              onClick={() => handleConfirm(entry.id, "VERIFIED")}
                              className="h-7 px-3 rounded-md text-[11px] font-semibold"
                            >
                              {isBusy ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : (
                                <Check className="size-3" />
                              )}
                              Xác nhận
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              disabled={isBusy}
                              onClick={() => handleConfirm(entry.id, "REJECTED")}
                              className="h-7 rounded-md text-[11px] border-destructive/35 text-destructive hover:bg-destructive/10"
                            >
                              Từ chối
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Sheet: Thao tác khác trên Mobile (nút •••) */}
      <Dialog open={moreSheetOpen} onOpenChange={setMoreSheetOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">Thao tác khác</DialogTitle>
            <DialogDescription>
              Các tiện ích nhanh cho quỹ {goal.name}.
            </DialogDescription>
          </DialogHeader>

          <div className="divide-y divide-border/70 -mx-5 border-t border-border/70">
            {canRecord && (
              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  setInviteOpen(true);
                }}
                className="w-full px-5 py-3.5 min-h-[52px] flex items-center gap-3 text-left hover:bg-muted/60 transition-colors"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UserPlus className="size-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  Mời người nhà vào quỹ
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                setSummaryOpen(true);
              }}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center gap-3 text-left hover:bg-muted/60 transition-colors"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ImageIcon className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Tạo ảnh báo cáo tháng
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                setReminderDay(
                  Math.max(1, Math.min(28, Number(goal.reminder_day) || 5))
                );
                setReminderOpen(true);
              }}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center gap-3 text-left hover:bg-muted/60 transition-colors"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarPlus className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Nhắc lịch hằng tháng
              </span>
            </button>

            {filteredEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  handleExportCsv();
                }}
                className="w-full px-5 py-3.5 min-h-[52px] flex items-center gap-3 text-left hover:bg-muted/60 transition-colors"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Download className="size-4" />
                </span>
                <span className="text-sm font-semibold text-foreground">
                  Xuất lịch sử Excel (.csv)
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                openSettingsDialog();
              }}
              className="w-full px-5 py-3.5 min-h-[52px] flex items-center gap-3 text-left hover:bg-muted/60 transition-colors"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground">
                <Settings className="size-4" />
              </span>
              <span className="text-sm font-semibold text-foreground">
                Cài đặt quỹ
              </span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Ghi nhận đóng góp / Lãi tiết kiệm / Giải ngân */}
      <Dialog
        open={contributeOpen}
        onOpenChange={(nextOpen) => {
          setContributeOpen(nextOpen);
          if (!nextOpen) {
            setContributeError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg sm:max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {canConfirm ? "Ghi nhận giao dịch quỹ" : "Ghi nhận đóng góp"}
            </DialogTitle>
            <DialogDescription>
              {recordMode === "CONTRIBUTION"
                ? "Làm theo 3 bước đơn giản bên dưới để chuyển khoản và gửi xác nhận."
                : recordMode === "INTEREST"
                  ? "Cộng tiền lãi tiết kiệm ngân hàng vào quỹ (xác nhận ngay, không cộng vào thành tích cá nhân)."
                  : "Ghi khoản chi / giải ngân ra khỏi quỹ kèm lý do và hóa đơn (xác nhận ngay)."}
            </DialogDescription>
          </DialogHeader>

          {canConfirm && (
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted/60 p-1">
              {(
                [
                  { id: "CONTRIBUTION", label: "Đóng góp" },
                  { id: "INTEREST", label: "Ghi lãi tiết kiệm" },
                  { id: "EXPENSE", label: "Giải ngân / Chi" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRecordMode(tab.id);
                    setContributeError(null);
                    submitKeyRef.current = null;
                  }}
                  className={cn(
                    "h-9 rounded-lg text-xs font-bold transition-colors px-2",
                    recordMode === tab.id
                      ? tab.id === "INTEREST"
                        ? "bg-teal-600 text-white shadow-xs"
                        : tab.id === "EXPENSE"
                          ? "bg-orange-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {recordMode === "CONTRIBUTION" && (
            <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted/40 border border-border/70 p-2.5 text-[11px] leading-snug">
              <div className="space-y-0.5">
                <span className="font-bold text-primary block">Bước 1</span>
                <span className="text-muted-foreground">
                  Quét QR chuyển tiền vào TK gia đình
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="font-bold text-primary block">Bước 2</span>
                <span className="text-muted-foreground">
                  Tải ảnh biên lai chuyển khoản
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="font-bold text-primary block">Bước 3</span>
                <span className="text-muted-foreground">
                  Bấm gửi chờ Trưởng quỹ xác nhận
                </span>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitContribution} className="space-y-4">
            {contributeError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {contributeError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="c-amount" className="text-sm font-semibold">
                {recordMode === "INTEREST"
                  ? "Số tiền lãi nhận được (VNĐ) *"
                  : recordMode === "EXPENSE"
                    ? "Số tiền giải ngân / chi quỹ (VNĐ) *"
                    : "Số tiền muốn đóng góp (VNĐ) *"}
              </Label>
              <MoneyInput
                id="c-amount"
                value={amount}
                onChange={setAmount}
                placeholder={
                  recordMode === "INTEREST" ? "250.000" : "3.500.000"
                }
                preset="fund"
                className="h-12 text-lg font-bold"
              />
            </div>

            {recordMode === "CONTRIBUTION" &&
              (hasBankAccount && vietQrUrl ? (
              <div className="rounded-2xl border border-primary/25 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                    <QrCode className="size-4" />
                    Bước 1: Quét mã VietQR ({goal.bank_name})
                  </p>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    Miễn phí · tự điền sẵn
                  </span>
                </div>

                <div className="relative mx-auto w-full max-w-[260px] aspect-[4/5] rounded-xl bg-white border border-border overflow-hidden flex items-center justify-center shadow-xs">
                  {qrLoading && !qrError && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/90 text-xs text-muted-foreground z-10">
                      <Loader2 className="size-5 animate-spin text-primary" />
                      Đang tạo mã VietQR...
                    </div>
                  )}
                  {qrError ? (
                    <p className="px-4 text-center text-xs text-destructive">
                      Chưa tải được ảnh QR. Bạn vẫn có thể sao chép STK bên dưới
                      để chuyển khoản bình thường.
                    </p>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={vietQrUrl}
                      src={vietQrUrl}
                      alt={`Mã VietQR ${goal.bank_name} ${goal.bank_account_no}`}
                      onLoad={() => setQrLoading(false)}
                      onError={() => {
                        setQrLoading(false);
                        setQrError(true);
                      }}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>

                <div className="rounded-lg bg-card border border-border/80 px-3 py-2 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">STK:</span>
                    <span className="font-mono font-bold text-foreground tabular-nums">
                      {goal.bank_account_no}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Nội dung CK:</span>
                    <span className="font-mono font-semibold text-foreground text-right truncate">
                      {transferContent}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyAccountNo}
                    className="h-9 bg-card text-xs font-semibold"
                  >
                    <Copy className="size-3.5" />
                    Sao chép STK
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyTransferContent}
                    className="h-9 bg-card text-xs font-semibold"
                  >
                    <Copy className="size-3.5" />
                    Sao chép ND
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={savingQr || qrError}
                    onClick={handleSaveQrImage}
                    className="h-9 text-xs font-semibold"
                  >
                    {savingQr ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Download className="size-3.5" />
                    )}
                    Lưu ảnh QR
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-3.5 text-xs sm:text-sm text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span>
                  Quỹ chưa gắn tài khoản ngân hàng. Bạn vẫn có thể ghi nhận
                  khoản đóng góp thủ công.
                </span>
                {canConfirm && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setContributeOpen(false);
                      openBankDialog();
                    }}
                    className="h-8 bg-card text-xs font-semibold shrink-0"
                  >
                    Gắn STK ngay
                  </Button>
                )}
              </div>
            ))}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-date" className="text-sm font-semibold">
                  {recordMode === "INTEREST"
                    ? "Ngày nhận lãi *"
                    : recordMode === "EXPENSE"
                      ? "Ngày chi / giải ngân *"
                      : "Ngày chuyển khoản *"}
                </Label>
                <Input
                  id="c-date"
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="h-11 tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="c-note" className="text-sm font-semibold">
                  {recordMode === "EXPENSE"
                    ? "Lý do chi quỹ"
                    : recordMode === "INTEREST"
                      ? "Nguồn tiền lãi"
                      : "Ghi chú (không bắt buộc)"}
                </Label>
                <Input
                  id="c-note"
                  placeholder={
                    recordMode === "INTEREST"
                      ? "VD: Lãi tiết kiệm tháng 12"
                      : recordMode === "EXPENSE"
                        ? "VD: Thanh toán tiền gạch móng"
                        : "VD: Đóng tiền tháng 12"
                  }
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            {recordMode !== "INTEREST" && (
              <div className="space-y-1.5">
                <Label htmlFor="c-receipt" className="text-sm font-semibold">
                  {recordMode === "EXPENSE"
                    ? "Ảnh hóa đơn / chứng từ (không bắt buộc)"
                    : "Bước 2: Tải ảnh biên lai chuyển khoản"}
                </Label>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="c-receipt"
                    className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 px-3 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground cursor-pointer truncate"
                  >
                    <Upload className="size-4 shrink-0" />
                    <span className="truncate">
                      {receiptFile ? receiptFile.name : "Chọn ảnh (tối đa 5 MB)"}
                    </span>
                  </label>
                  <input
                    ref={fileInputRef}
                    id="c-receipt"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/heic"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  {receiptFile && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        setReceiptFile(null);
                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setContributeOpen(false)}
                disabled={submitting}
                className="h-11"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={submitting || amount < 1000}
                className={cn(
                  "h-11 px-6 text-base font-bold",
                  recordMode === "INTEREST" &&
                    "bg-teal-600 hover:bg-teal-700 text-white",
                  recordMode === "EXPENSE" &&
                    "bg-orange-600 hover:bg-orange-700 text-white"
                )}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : recordMode === "INTEREST" ? (
                  "Ghi nhận tiền lãi"
                ) : recordMode === "EXPENSE" ? (
                  "Ghi nhận giải ngân"
                ) : (
                  "Bước 3: Gửi đóng góp"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Thêm / Sửa cột mốc hành trình */}
      <Dialog
        open={milestoneDialogOpen}
        onOpenChange={setMilestoneDialogOpen}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">
              {editingMilestoneId ? "Sửa cột mốc hành trình" : "Thêm cột mốc mới"}
            </DialogTitle>
            <DialogDescription>
              Đặt các chặng nhỏ để cả nhà nhìn rõ từng bước tiến gần ước mơ.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveMilestone} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="ms-title" className="text-sm font-semibold">
                Tên cột mốc *
              </Label>
              <Input
                id="ms-title"
                required
                placeholder="VD: Đủ tiền móng"
                value={milestoneTitle}
                onChange={(e) => setMilestoneTitle(e.target.value)}
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ms-target" className="text-sm font-semibold">
                Số tiền cần đạt (VNĐ) *
              </Label>
              <MoneyInput
                id="ms-target"
                value={milestoneTarget}
                onChange={setMilestoneTarget}
                placeholder="275.000.000"
                preset="goal"
                className="h-11 font-bold"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMilestoneDialogOpen(false)}
                disabled={savingMilestone}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={
                  savingMilestone ||
                  milestoneTitle.trim().length < 2 ||
                  milestoneTarget < 100_000
                }
                className="font-bold"
              >
                {savingMilestone ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  "Lưu cột mốc"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Lịch nhắc đóng quỹ hằng tháng (.ics) */}
      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">Nhắc lịch hằng tháng</DialogTitle>
            <DialogDescription>
              Tải tệp lịch chuẩn (.ics) để thêm nhắc hẹn lặp hằng tháng thẳng
              vào lịch iPhone, Android hoặc Google Calendar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rem-day" className="text-sm font-semibold">
                Chọn ngày nhắc mỗi tháng (từ ngày 1 đến 28)
              </Label>
              <select
                id="rem-day"
                value={reminderDay}
                onChange={(e) => setReminderDay(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-semibold"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Ngày {day} hằng tháng
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                size="lg"
                onClick={handleDownloadIcs}
                className="h-11 font-bold"
              >
                <Download className="size-4" />
                Tải file nhắc lịch (.ics)
              </Button>

              {canConfirm && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingReminderDay}
                  onClick={handleSaveReminderDay}
                  className="h-10 font-semibold"
                >
                  {savingReminderDay ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    `Lưu ngày ${reminderDay} làm mặc định của quỹ`
                  )}
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Mời người nhà (Ưu tiên Link mời 1 chạm + Zalo Share) */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">Mời người nhà vào quỹ</DialogTitle>
            <DialogDescription>
              Gửi link mời qua Zalo hoặc tin nhắn — người nhà bấm vào là thấy
              ngay tên quỹ &amp; ảnh bìa ước mơ để tham gia trong 1 chạm.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-primary/25 bg-emerald-50/70 dark:bg-emerald-950/40 p-4 space-y-3">
              <p className="text-xs font-bold text-primary flex items-center gap-1.5">
                <Link2 className="size-4" />
                Link mời 1 chạm (Khuyên dùng)
              </p>
              <div className="rounded-xl border border-border bg-white dark:bg-slate-900 px-3 py-2.5 text-xs font-mono text-foreground break-all select-all">
                {inviteLink}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleCopyInviteLink}
                  className="h-11 text-sm font-bold"
                >
                  {copiedLink ? (
                    <>
                      <Check className="size-4" />
                      Đã sao chép link
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      Sao chép link
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleShareInviteLink}
                  className="h-11 text-sm font-bold bg-white dark:bg-slate-800"
                >
                  <Share2 className="size-4" />
                  Chia sẻ ngay
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-dashed border-border px-4 py-3">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Hoặc nhập mã 8 ký tự
                </p>
                <p className="text-lg font-mono font-bold tracking-[0.18em] text-foreground select-all">
                  {goal.invite_code}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopyInviteCode}
                className="h-9 text-xs font-semibold"
              >
                {copiedCode ? (
                  <>
                    <Check className="size-3.5 text-primary" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    Chép mã
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Cài đặt quỹ */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="sm:max-w-lg sm:max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">Cài đặt quỹ</DialogTitle>
            <DialogDescription>
              {canConfirm
                ? "Chỉnh sửa thông tin ước mơ, tài khoản VietQR hoặc trạng thái quỹ."
                : "Quản lý việc tham gia quỹ của bạn."}
            </DialogDescription>
          </DialogHeader>

          {canConfirm ? (
            <div className="space-y-5">
              <form onSubmit={handleSaveSettings} className="space-y-4">
                {settingsError && (
                  <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {settingsError}
                  </div>
                )}

                <CoverPicker
                  category={editCategory}
                  coverImage={editCover}
                  onChange={(next) => {
                    setEditCategory(next.category);
                    setEditCover(next.coverImage);
                  }}
                />

                <div className="space-y-1.5">
                  <Label htmlFor="set-name" className="text-sm font-semibold">
                    Tên quỹ *
                  </Label>
                  <Input
                    id="set-name"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-11"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-target" className="text-sm font-semibold">
                    Số tiền mục tiêu (VNĐ) *
                  </Label>
                  <MoneyInput
                    id="set-target"
                    value={editTarget}
                    onChange={setEditTarget}
                    preset="goal"
                    className="h-11 font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="set-desc" className="text-sm font-semibold">
                    Mô tả ngắn
                  </Label>
                  <Input
                    id="set-desc"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    className="h-11"
                  />
                </div>

                <Separator />

                <div className="space-y-3">
                  <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
                    <Landmark className="size-4 text-primary" />
                    Tài khoản ngân hàng nhận quỹ (VietQR)
                  </p>
                  <div className="space-y-1">
                    <Label htmlFor="set-bank-bin" className="text-xs font-semibold">
                      Ngân hàng
                    </Label>
                    <select
                      id="set-bank-bin"
                      value={editBankBin}
                      onChange={(e) => setEditBankBin(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium"
                    >
                      <option value="">-- Không gắn tài khoản --</option>
                      {VIETNAM_BANKS.map((bank) => (
                        <option key={bank.bin} value={bank.bin}>
                          {bank.name} ({bank.shortName})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="set-bank-no" className="text-xs font-semibold">
                        Số tài khoản
                      </Label>
                      <Input
                        id="set-bank-no"
                        inputMode="numeric"
                        value={editBankNo}
                        onChange={(e) => setEditBankNo(e.target.value)}
                        className="h-10 tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="set-bank-name" className="text-xs font-semibold">
                        Tên chủ tài khoản
                      </Label>
                      <Input
                        id="set-bank-name"
                        value={editBankName}
                        onChange={(e) =>
                          setEditBankName(e.target.value.toUpperCase())
                        }
                        className="h-10 uppercase"
                      />
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full h-11 font-bold rounded-xl"
                >
                  {savingSettings ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Đang lưu...
                    </>
                  ) : (
                    "Lưu thay đổi"
                  )}
                </Button>
              </form>

              <Separator />

              {/* Lưu trữ / Mở lại quỹ */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-foreground">
                    {isArchived ? "Mở lại quỹ" : "Lưu trữ quỹ"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {isArchived
                      ? "Đưa quỹ quay lại danh sách Đang thực hiện."
                      : "Cất gọn quỹ đã hoàn thành mà vẫn giữ nguyên lịch sử."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={statusUpdating}
                  onClick={handleToggleArchive}
                  className="h-9 bg-card shrink-0 font-semibold"
                >
                  {statusUpdating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : isArchived ? (
                    <>
                      <RotateCcw className="size-4" />
                      Mở lại quỹ
                    </>
                  ) : (
                    <>
                      <Archive className="size-4" />
                      Lưu trữ quỹ
                    </>
                  )}
                </Button>
              </div>

              {/* Vùng đỏ dành riêng cho OWNER */}
              {isOwner ? (
                <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 space-y-2.5">
                  <p className="text-sm font-bold text-destructive">
                    Xóa vĩnh viễn quỹ
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Thao tác này xóa toàn bộ dữ liệu và lịch sử đóng góp của quỹ
                    và không thể hoàn tác.
                  </p>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      setConfirmDeleteName("");
                      setDeleteDialogOpen(true);
                    }}
                    className="h-9 font-semibold"
                  >
                    <Trash2 className="size-4" />
                    Xóa vĩnh viễn quỹ
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Bạn có thể rời khỏi quỹ này bất cứ lúc nào.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLeaveDialogOpen(true)}
                    className="h-9 border-destructive/40 text-destructive hover:bg-destructive/10 shrink-0 font-semibold"
                  >
                    <LogOut className="size-4" />
                    Rời khỏi quỹ
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground leading-relaxed">
                Bạn đang tham gia với vai trò{" "}
                <strong className="text-foreground">
                  {ROLE_LABELS[currentUserRole]}
                </strong>
                . Nếu không muốn theo dõi quỹ này nữa, bạn có thể rời khỏi quỹ.
              </div>
              <Button
                type="button"
                variant="destructive"
                onClick={() => setLeaveDialogOpen(true)}
                className="w-full h-11 font-bold"
              >
                <LogOut className="size-4" />
                Rời khỏi quỹ
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Xác nhận Xóa vĩnh viễn quỹ (bắt buộc nhập đúng tên quỹ) */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">
              Xác nhận xóa vĩnh viễn quỹ
            </DialogTitle>
            <DialogDescription>
              Để tránh bấm nhầm, vui lòng nhập chính xác tên quỹ{" "}
              <strong className="text-foreground">{goal.name}</strong> bên dưới.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeleteGoal} className="space-y-4">
            <Input
              placeholder={goal.name}
              value={confirmDeleteName}
              onChange={(e) => setConfirmDeleteName(e.target.value)}
              className="h-11"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteDialogOpen(false)}
                disabled={deletingGoal}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={
                  deletingGoal || confirmDeleteName.trim() !== goal.name.trim()
                }
                className="font-bold"
              >
                {deletingGoal ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang xóa...
                  </>
                ) : (
                  "Xóa vĩnh viễn"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Xác nhận Rời khỏi quỹ */}
      <Dialog open={leaveDialogOpen} onOpenChange={setLeaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rời khỏi quỹ này?</DialogTitle>
            <DialogDescription>
              Bạn sẽ không còn thấy quỹ <strong>{goal.name}</strong> trên trang
              chủ của mình (có thể tham gia lại bằng link mời nếu cần).
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setLeaveDialogOpen(false)}
              disabled={leavingGoal}
            >
              Ở lại
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={leavingGoal}
              onClick={handleLeaveGoal}
              className="font-bold"
            >
              {leavingGoal ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Xác nhận rời quỹ"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Xác nhận gỡ thành viên (OWNER) */}
      <Dialog
        open={Boolean(removeTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setRemoveTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Gỡ {removeTarget?.fullName} khỏi quỹ?</DialogTitle>
            <DialogDescription>
              Người này sẽ không còn quyền xem hay đóng góp vào quỹ{" "}
              <strong>{goal.name}</strong>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRemoveTarget(null)}
              disabled={removingMember}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={removingMember}
              onClick={handleRemoveMember}
              className="font-bold"
            >
              {removingMember ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Gỡ khỏi quỹ"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Cập nhật tài khoản ngân hàng nhận quỹ (nhanh) */}
      <Dialog open={bankDialogOpen} onOpenChange={setBankDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-lg">
              Tài khoản ngân hàng nhận quỹ
            </DialogTitle>
            <DialogDescription>
              Dùng để tự động tạo mã VietQR miễn phí cho cả nhà quét. Tiền
              chuyển thẳng vào tài khoản này, CoNest không giữ tiền hộ.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBank} className="space-y-4">
            {bankError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {bankError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="edit-bank-bin" className="text-sm font-semibold">
                Ngân hàng *
              </Label>
              <select
                id="edit-bank-bin"
                required
                value={bankBin}
                onChange={(e) => setBankBin(e.target.value)}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">-- Chọn ngân hàng --</option>
                {VIETNAM_BANKS.map((bank) => (
                  <option key={bank.bin} value={bank.bin}>
                    {bank.name} ({bank.shortName})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-bank-no" className="text-sm font-semibold">
                Số tài khoản *
              </Label>
              <Input
                id="edit-bank-no"
                required
                inputMode="numeric"
                placeholder="Ví dụ: 0123456789"
                value={bankAccountNo}
                onChange={(e) => setBankAccountNo(e.target.value)}
                className="h-11 tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-bank-name" className="text-sm font-semibold">
                Tên chủ tài khoản (không dấu) *
              </Label>
              <Input
                id="edit-bank-name"
                required
                placeholder="Ví dụ: NGUYEN VAN A"
                value={bankAccountName}
                onChange={(e) =>
                  setBankAccountName(e.target.value.toUpperCase())
                }
                className="h-11 uppercase"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBankDialogOpen(false)}
                disabled={savingBank}
                className="h-11"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingBank}
                className="h-11 px-6 text-base font-bold"
              >
                {savingBank ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  "Lưu tài khoản"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Sửa mức góp dự kiến hàng tháng của tôi */}
      <Dialog open={editTargetOpen} onOpenChange={setEditTargetOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">
              Mức góp dự kiến mỗi tháng
            </DialogTitle>
            <DialogDescription>
              Số này dùng để ước tính thời gian cả nhà đạt mục tiêu và tự trừ
              vào mục Chi tiêu của tôi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveMyTarget} className="space-y-4">
            {targetError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {targetError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="my-monthly" className="text-sm font-semibold">
                Mỗi tháng bạn dự kiến góp bao nhiêu?
              </Label>
              <MoneyInput
                id="my-monthly"
                value={myMonthlyDraft}
                onChange={setMyMonthlyDraft}
                placeholder="3.500.000"
                preset="fund"
                className="h-12 text-lg font-bold"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTargetOpen(false)}
                disabled={savingTarget}
                className="h-11"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingTarget}
                className="h-11 px-6 text-base font-bold"
              >
                {savingTarget ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  "Lưu"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Hồ sơ thành viên trong quỹ */}
      <Dialog
        open={Boolean(selectedMember)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedMember(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg sm:max-h-[88vh] overflow-y-auto">
          {selectedMember && (
            <>
              <div className="flex flex-col items-center text-center space-y-2.5 pt-2">
                <UserAvatar
                  userId={selectedMember.userId}
                  name={selectedMember.fullName}
                  avatarUrl={selectedMember.avatarUrl}
                  size="xl"
                  className="ring-2 ring-accent-gold/40"
                />
                <div className="space-y-1.5">
                  <DialogTitle className="text-xl text-foreground">
                    {selectedMember.fullName}
                  </DialogTitle>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {selectedMember.nickname && (
                      <Badge variant="gold">
                        {selectedMember.nickname}
                      </Badge>
                    )}
                    <Badge
                      variant={
                        selectedMember.role === "OWNER" ? "primary" : "default"
                      }
                    >
                      {ROLE_LABELS[selectedMember.role]}
                    </Badge>
                  </div>
                </div>
                {selectedMember.bio && (
                  <p className="text-sm text-muted-foreground italic max-w-sm leading-relaxed">
                    &ldquo;{selectedMember.bio}&rdquo;
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-muted/50 border border-border p-3.5 text-center space-y-0.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Đã góp trong quỹ này
                  </p>
                  <p className="font-display text-lg font-semibold text-primary tabular-nums">
                    <Money amount={selectedMember.verifiedTotal} />
                  </p>
                </div>
                <div className="rounded-xl bg-muted/50 border border-border p-3.5 text-center space-y-0.5">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Tỷ trọng đóng góp
                  </p>
                  <p className="font-display text-lg font-semibold text-foreground tabular-nums">
                    {selectedMemberShare}%
                  </p>
                </div>
              </div>

              {selectedMemberStats && (
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Huy hiệu trong quỹ
                  </p>
                  <BadgeList
                    badges={selectedMemberStats.badges}
                    emptyText="Chưa có huy hiệu nào trong quỹ này."
                  />
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Các lần đóng góp đã xác nhận (
                  {selectedMemberVerifiedEntries.length})
                </p>

                {selectedMemberVerifiedEntries.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground rounded-xl border border-dashed border-border">
                    {selectedMember.fullName} chưa có khoản đóng góp nào được
                    xác nhận.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 border-y border-border/70">
                    {selectedMemberVerifiedEntries.map((entry) => (
                      <div
                        key={entry.id}
                        className="py-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatDateVN(
                                String(entry.transaction_date).slice(0, 10)
                              )}
                            </p>
                            {entry.note && (
                              <p className="text-sm font-medium text-foreground">
                                {entry.note}
                              </p>
                            )}
                          </div>
                          <p
                            className={cn(
                              "text-sm sm:text-base font-semibold tabular-nums shrink-0",
                              entry.amount >= 0
                                ? "text-primary"
                                : "text-destructive"
                            )}
                          >
                            <Money
                              amount={entry.amount}
                              prefix={entry.amount >= 0 ? "+" : ""}
                            />
                          </p>
                        </div>

                        {entry.receipt_url && (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => handleOpenReceipt(entry.receipt_url!)}
                            className="h-7 text-xs bg-card"
                          >
                            <FileImage className="size-3.5" />
                            Xem ảnh chuyển khoản
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setMemberFilter(selectedMember.userId);
                    setSelectedMember(null);
                    document
                      .getElementById("history-section")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  Lọc ở danh sách chung
                </Button>
                <Button type="button" onClick={() => setSelectedMember(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog: Thẻ ảnh tổng kết tháng (HTML5 Canvas 2D) */}
      <SummaryCardDialog
        open={summaryOpen}
        onOpenChange={setSummaryOpen}
        goalName={goal.name}
        goalCategoryLabel={dream.label}
        coverImage={resolveGoalCover(goal.cover_image, goal.category)}
        currentBalance={verifiedBalance}
        targetAmount={targetAmount}
        entries={entries}
        memberNames={memberNames}
        milestones={sortedMilestones}
      />

      {/* Dialog: Xem ảnh chuyển khoản (Signed URL 60s) */}
      <Dialog
        open={receiptModalOpen}
        onOpenChange={(nextOpen) => {
          setReceiptModalOpen(nextOpen);
          if (!nextOpen) {
            setReceiptSignedUrl(null);
            setReceiptError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ảnh chuyển khoản</DialogTitle>
            <DialogDescription>
              Ảnh riêng tư của quỹ, liên kết tự hết hạn sau 60 giây.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-[220px] flex items-center justify-center rounded-xl border border-border bg-muted/30 overflow-hidden p-2">
            {receiptLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                Đang mở ảnh...
              </div>
            ) : receiptError ? (
              <p className="text-sm text-destructive px-4 text-center">
                {receiptError}
              </p>
            ) : receiptSignedUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={receiptSignedUrl}
                alt="Ảnh chuyển khoản"
                className="max-h-[65vh] w-auto rounded-lg object-contain"
              />
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
