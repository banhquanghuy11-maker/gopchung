"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileImage,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Upload,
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
import { MoneyInput } from "@/components/money-input";
import { useToast } from "@/components/toast-provider";
import {
  createLedgerEntryAction,
  getReceiptSignedUrlAction,
  reviewLedgerEntryAction,
  saveSimpleMonthlyTargetAction,
  updateGoalBankAction,
  updateMemberRoleAction,
} from "@/app/goals/actions";
import {
  VIETNAM_BANKS,
  buildTransferContent,
  buildVietQrUrl,
  findBankByBin,
} from "@/lib/banks";
import {
  computeProgressPercent,
  toISODateLocal,
} from "@/lib/finance/goalHelpers";
import {
  estimateMonthsRemaining,
  formatSimpleDuration,
} from "@/lib/finance/simpleGoal";
import { formatDateVN, formatVND } from "@/lib/format";
import { buildExportFilename, buildLedgerCsv } from "@/lib/exportCsv";
import {
  ALLOWED_RECEIPT_MIME_TYPES,
  MAX_RECEIPT_SIZE_BYTES,
} from "@/lib/phase2/schemas";
import {
  LEDGER_STATUS_LABELS,
  ROLE_LABELS,
  type GoalMemberRole,
  type GoalRow,
  type LedgerEntryRow,
  type LedgerEntryStatus,
  type MemberWithProfile,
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
  entries: LedgerEntryRow[];
  members: SimpleMemberCardData[];
  memberNames: Record<string, string>;
}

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

export function SimpleGoalView({
  goal,
  currentUserId,
  currentUserName,
  currentUserRole,
  verifiedBalance,
  entries,
  members,
  memberNames,
}: SimpleGoalViewProps) {
  const router = useRouter();
  const toast = useToast();
  const canRecord = currentUserRole !== "VIEWER";
  const canConfirm =
    currentUserRole === "OWNER" || currentUserRole === "TREASURER";
  const isOwner = currentUserRole === "OWNER";

  const hasBankAccount = Boolean(
    goal.bank_bin && goal.bank_account_no && goal.bank_account_name
  );
  const transferContent = React.useMemo(
    () => buildTransferContent(currentUserName),
    [currentUserName]
  );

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
  const pendingCount = entries.filter((e) => e.status === "PENDING").length;
  const rejectedCount = entries.filter((e) => e.status === "REJECTED").length;
  const totalMemberVerified = members.reduce(
    (sum, m) => sum + Math.max(0, m.verifiedTotal),
    0
  );

  // Dialog ghi nhận đóng góp (3 bước + VietQR)
  const [contributeOpen, setContributeOpen] = React.useState(false);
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

  // Debounce số tiền tạo ảnh VietQR để khi gõ số không bị nháy ảnh liên tục
  React.useEffect(() => {
    if (!contributeOpen || !hasBankAccount) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQrAmount(amount);
      setQrLoading(true);
      setQrError(false);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [amount, contributeOpen, hasBankAccount]);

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

  // Dialog cài đặt / cập nhật tài khoản nhận quỹ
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

  // Dialog mời người nhà
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  // Dialog sửa mức góp dự kiến/tháng của chính mình
  const [editTargetOpen, setEditTargetOpen] = React.useState(false);
  const [myMonthlyDraft, setMyMonthlyDraft] = React.useState(() => {
    const me = members.find((m) => m.userId === currentUserId);
    return me?.monthlyTarget ?? 0;
  });
  const [savingTarget, setSavingTarget] = React.useState(false);
  const [targetError, setTargetError] = React.useState<string | null>(null);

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

  // Feedback & action state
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
      return true;
    });
  }, [entries, memberFilter, statusFilter]);

  const selectedMemberEntries = React.useMemo(() => {
    if (!selectedMember) {
      return [];
    }
    return entries.filter((e) => e.user_id === selectedMember.userId);
  }, [entries, selectedMember]);

  const handleCopyInvite = async () => {
    await copyText(goal.invite_code);
    setCopied(true);
    toast.success("Đã sao chép mã mời!");
    window.setTimeout(() => setCopied(false), 2000);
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
    const supabase = receiptFile ? createClient() : null;

    try {
      if (receiptFile && supabase) {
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

      const result = await createLedgerEntryAction({
        goalId: goal.id,
        amount,
        type: "DEPOSIT",
        transactionDate: txDate,
        note,
        receiptPath: uploadedPath,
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

      submitKeyRef.current = null;
      setContributeOpen(false);
      setAmount(0);
      setDebouncedQrAmount(0);
      setNote("");
      setReceiptFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      const okMsg = "Đã gửi! Chờ Trưởng quỹ xác nhận đã nhận tiền.";
      setBanner({
        type: "success",
        message: okMsg,
      });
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
    setBanner({
      type: "success",
      message: okMsg,
    });
    toast.success(okMsg);
    router.refresh();
  };

  const handleConfirm = async (
    entryId: string,
    decision: "VERIFIED" | "REJECTED"
  ) => {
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
      setBanner({
        type: "error",
        message: msg,
      });
      toast.error(msg);
      return;
    }

    const okMsg =
      decision === "VERIFIED"
        ? "Đã xác nhận nhận được tiền!"
        : "Đã từ chối khoản này.";
    setBanner({
      type: "success",
      message: okMsg,
    });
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
      setBanner({
        type: "error",
        message: msg,
      });
      toast.error(msg);
      return;
    }

    setBanner({
      type: "success",
      message: "Đã cập nhật vai trò thành viên.",
    });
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
    <div className="space-y-6">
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

      {/* PHẦN 1: THẺ TỔNG QUAN */}
      <Card className="rounded-2xl shadow-sm border-primary/20 bg-gradient-to-br from-emerald-50/90 via-card to-card">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-muted-foreground">
                Cả nhà đã gom được
              </p>
              <Badge className="text-sm font-bold h-7 px-3 tabular-nums">
                {progressPercent.toLocaleString("vi-VN")}%
              </Badge>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums">
              <span className="text-3xl sm:text-4xl font-bold text-primary">
                {formatVND(verifiedBalance)}
              </span>
              <span className="text-base text-muted-foreground">
                / {formatVND(targetAmount)}
              </span>
            </div>

            <div className="h-4 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${clampedPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-sm">
              <CalendarClock className="size-4 text-primary shrink-0" />
              {monthsRemaining === 0 ? (
                <span className="font-bold text-primary">
                  Chúc mừng cả nhà đã đạt đủ mục tiêu!
                </span>
              ) : monthsRemaining !== null ? (
                <span className="text-foreground">
                  Dự kiến còn khoảng{" "}
                  <strong className="text-primary">
                    {formatSimpleDuration(monthsRemaining)}
                  </strong>{" "}
                  <span className="text-muted-foreground tabular-nums">
                    (cả nhà góp {formatVND(totalMonthlyTarget)}/tháng)
                  </span>
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Nhập mức góp dự kiến mỗi tháng bên dưới để ước tính ngày hoàn
                  thành.
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {canRecord && (
              <Button
                type="button"
                size="lg"
                onClick={() => {
                  setContributeError(null);
                  setQrError(false);
                  setContributeOpen(true);
                }}
                className="h-12 text-base font-bold rounded-xl shadow-sm shadow-primary/25"
              >
                <Plus className="size-5" />
                Ghi nhận đóng góp
              </Button>
            )}
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => setInviteOpen(true)}
              className={cn(
                "h-12 text-base font-bold rounded-xl bg-card",
                !canRecord && "sm:col-span-2"
              )}
            >
              <UserPlus className="size-5" />
              Mời người nhà
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* THẺ GỌN: TÀI KHOẢN GIỮ QUỸ GIA ĐÌNH */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Landmark className="size-5" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold text-foreground">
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
                className="h-9 rounded-xl bg-card text-xs sm:text-sm font-semibold"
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
                className="h-9 rounded-xl text-xs sm:text-sm font-semibold"
              >
                <QrCode className="size-3.5" />
                {hasBankAccount
                  ? "Cập nhật tài khoản nhận quỹ"
                  : "Cập nhật tài khoản nhận quỹ"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* PHẦN 2: THỐNG KÊ TỪNG THÀNH VIÊN */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
          <h2 className="text-lg sm:text-xl font-bold text-foreground">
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
            const initial = (member.fullName.trim()[0] ?? "N").toUpperCase();
            const canChangeRole =
              isOwner && !isMe && member.role !== "OWNER";

            return (
              <Card
                key={member.userId}
                className="rounded-2xl shadow-sm flex flex-col justify-between"
              >
                <CardContent className="p-4 sm:p-5 space-y-4">
                  <button
                    type="button"
                    onClick={() => setSelectedMember(member)}
                    className="w-full text-left flex items-center justify-between gap-2 group focus:outline-none"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/12 text-base font-bold text-primary">
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-base text-foreground group-hover:text-primary transition-colors truncate">
                          {member.fullName}
                          {isMe ? " (Bạn)" : ""}
                        </p>
                        <Badge
                          variant={
                            member.role === "OWNER" ? "default" : "secondary"
                          }
                          className="mt-0.5 text-[11px] font-semibold"
                        >
                          {ROLE_LABELS[member.role]}
                        </Badge>
                      </div>
                    </div>
                    <ChevronRight className="size-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  <div className="space-y-1.5 tabular-nums">
                    <p className="text-xs text-muted-foreground">
                      Tổng tiền đã góp
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xl font-bold text-primary">
                        {formatVND(member.verifiedTotal)}
                      </span>
                      <span className="text-xs font-bold text-foreground">
                        {share}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{
                          width: `${Math.max(0, Math.min(100, share))}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl bg-muted/40 border border-border/70 px-3 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">
                        Dự kiến góp mỗi tháng
                      </p>
                      <p className="text-sm font-bold text-foreground tabular-nums">
                        {member.monthlyTarget > 0
                          ? formatVND(member.monthlyTarget)
                          : "Chưa đặt"}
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
                        className="h-8 text-xs font-semibold bg-card shrink-0"
                      >
                        <Pencil className="size-3.5" />
                        Sửa
                      </Button>
                    )}
                  </div>

                  {canChangeRole && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/60">
                      <span className="text-xs text-muted-foreground">
                        Quyền hạn
                      </span>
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
                          className="h-8 rounded-lg border border-input bg-card px-2 text-xs font-semibold"
                        >
                          <option value="TREASURER">Thủ quỹ</option>
                          <option value="MEMBER">Thành viên</option>
                          <option value="VIEWER">Chỉ xem (ba mẹ)</option>
                        </select>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* PHẦN 3: LỊCH SỬ ĐÓNG GÓP CHUNG CỦA CẢ NHÀ */}
      <Card id="history-section" className="rounded-2xl shadow-sm">
        <CardHeader className="pb-3 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <CardTitle className="text-lg sm:text-xl font-bold">
              Lịch sử đóng góp chung
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              {filteredEntries.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExportCsv}
                  className="h-10 rounded-xl bg-card text-sm font-semibold"
                >
                  <Download className="size-4" />
                  Xuất Excel (.csv)
                </Button>
              )}

              <select
                aria-label="Lọc theo tên thành viên"
                value={memberFilter}
                onChange={(e) => setMemberFilter(e.target.value)}
                className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-medium sm:w-52"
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

          <div className="flex flex-wrap gap-2">
            {statusPillOptions.map((pill) => (
              <button
                key={pill.value}
                type="button"
                onClick={() => setStatusFilter(pill.value)}
                className={cn(
                  "h-9 rounded-full border px-4 text-xs sm:text-sm font-semibold transition-colors",
                  statusFilter === pill.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          {filteredEntries.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Chưa có khoản đóng góp nào phù hợp.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredEntries.map((entry) => {
                const authorName = memberNames[entry.user_id] ?? "Thành viên";
                const isBusy = reviewingId === entry.id;
                const isPositive = entry.amount >= 0;

                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-border bg-background/60 p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base text-foreground">
                            {authorName}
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
                              "text-xs font-semibold",
                              entry.status === "PENDING" &&
                                "bg-amber-100 text-amber-900 border border-amber-300"
                            )}
                          >
                            {LEDGER_STATUS_LABELS[entry.status]}
                          </Badge>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground tabular-nums">
                          Ngày{" "}
                          {formatDateVN(
                            String(entry.transaction_date).slice(0, 10)
                          )}
                          {entry.note ? ` · ${entry.note}` : ""}
                        </p>
                      </div>

                      <p
                        className={cn(
                          "text-xl font-bold tabular-nums shrink-0",
                          entry.status === "REJECTED"
                            ? "line-through text-muted-foreground"
                            : isPositive
                              ? "text-emerald-700"
                              : "text-rose-600"
                        )}
                      >
                        {isPositive ? "+" : ""}
                        {formatVND(entry.amount)}
                      </p>
                    </div>

                    {(entry.receipt_url ||
                      (canConfirm && entry.status === "PENDING")) && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/60">
                        {entry.receipt_url && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenReceipt(entry.receipt_url!)}
                            className="h-9 text-xs sm:text-sm bg-card font-medium"
                          >
                            <FileImage className="size-4" />
                            Xem ảnh chuyển khoản
                          </Button>
                        )}

                        {canConfirm && entry.status === "PENDING" && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleConfirm(entry.id, "VERIFIED")}
                              className="h-9 px-4 text-xs sm:text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                              {isBusy ? (
                                <Loader2 className="size-4 animate-spin" />
                              ) : (
                                <Check className="size-4" />
                              )}
                              Xác nhận đã nhận tiền
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleConfirm(entry.id, "REJECTED")}
                              className="h-9 text-xs sm:text-sm border-destructive/40 text-destructive hover:bg-destructive/10"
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

      {/* Dialog 1: Ghi nhận đóng góp (Luồng 3 bước + VietQR) */}
      <Dialog
        open={contributeOpen}
        onOpenChange={(nextOpen) => {
          setContributeOpen(nextOpen);
          if (!nextOpen) {
            setContributeError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">Ghi nhận đóng góp</DialogTitle>
            <DialogDescription>
              Làm theo 3 bước đơn giản bên dưới để chuyển khoản và gửi xác nhận.
            </DialogDescription>
          </DialogHeader>

          {/* Hướng dẫn 3 bước nhỏ gọn */}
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

          <form onSubmit={handleSubmitContribution} className="space-y-4">
            {contributeError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {contributeError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="c-amount" className="text-sm font-semibold">
                Số tiền muốn đóng góp (VNĐ) *
              </Label>
              <MoneyInput
                id="c-amount"
                value={amount}
                onChange={setAmount}
                placeholder="3.500.000"
                preset="fund"
                className="h-12 text-lg font-bold"
              />
            </div>

            {/* Khối VietQR tự động */}
            {hasBankAccount && vietQrUrl ? (
              <div className="rounded-2xl border border-primary/25 bg-emerald-50/50 p-3.5 space-y-3">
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
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="c-date" className="text-sm font-semibold">
                  Ngày chuyển khoản *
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
                  Ghi chú (không bắt buộc)
                </Label>
                <Input
                  id="c-note"
                  placeholder="VD: Đóng tiền tháng 12"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-11"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="c-receipt" className="text-sm font-semibold">
                Bước 2: Tải ảnh biên lai chuyển khoản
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
                className="h-11 px-6 text-base font-bold"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang gửi...
                  </>
                ) : (
                  "Bước 3: Gửi đóng góp"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog: Cập nhật tài khoản ngân hàng nhận quỹ */}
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

      {/* Dialog 2: Mời người nhà */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">Mời người nhà vào quỹ</DialogTitle>
            <DialogDescription>
              Gửi mã này cho người thân. Họ vào mục{" "}
              <strong>Nhập mã vào quỹ</strong> là tham gia được ngay.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 py-5 text-center">
            <p className="text-3xl font-mono font-bold tracking-[0.2em] text-primary select-all">
              {goal.invite_code}
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={handleCopyInvite}
            className="w-full h-12 text-base font-bold"
          >
            {copied ? (
              <>
                <Check className="size-5" />
                Đã sao chép mã mời
              </>
            ) : (
              <>
                <Copy className="size-5" />
                Sao chép mã mời
              </>
            )}
          </Button>
        </DialogContent>
      </Dialog>

      {/* Dialog 3: Sửa mức góp dự kiến hàng tháng của tôi */}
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

      {/* Dialog 4: Lịch sử đóng góp riêng của 1 thành viên */}
      <Dialog
        open={Boolean(selectedMember)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSelectedMember(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg">
              Lịch sử đóng góp của {selectedMember?.fullName}
            </DialogTitle>
            <DialogDescription className="tabular-nums">
              Tổng đã xác nhận:{" "}
              <strong className="text-primary">
                {formatVND(selectedMember?.verifiedTotal ?? 0)}
              </strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5">
            {selectedMemberEntries.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {selectedMember?.fullName} chưa có khoản đóng góp nào.
              </p>
            ) : (
              selectedMemberEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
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
                      <Badge
                        variant={
                          entry.status === "VERIFIED"
                            ? "default"
                            : entry.status === "REJECTED"
                              ? "destructive"
                              : "secondary"
                        }
                        className={cn(
                          "text-[11px]",
                          entry.status === "PENDING" &&
                            "bg-amber-100 text-amber-900 border border-amber-300"
                        )}
                      >
                        {LEDGER_STATUS_LABELS[entry.status]}
                      </Badge>
                    </div>
                    <p
                      className={cn(
                        "text-base font-bold tabular-nums shrink-0",
                        entry.status === "REJECTED"
                          ? "line-through text-muted-foreground"
                          : entry.amount >= 0
                            ? "text-emerald-700"
                            : "text-rose-600"
                      )}
                    >
                      {entry.amount >= 0 ? "+" : ""}
                      {formatVND(entry.amount)}
                    </p>
                  </div>

                  {entry.receipt_url && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenReceipt(entry.receipt_url!)}
                      className="h-8 text-xs bg-card"
                    >
                      <FileImage className="size-3.5" />
                      Xem ảnh chuyển khoản
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>

          <DialogFooter>
            {selectedMember && (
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
            )}
            <Button type="button" onClick={() => setSelectedMember(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog 5: Xem ảnh chuyển khoản (Signed URL 60s) */}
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
