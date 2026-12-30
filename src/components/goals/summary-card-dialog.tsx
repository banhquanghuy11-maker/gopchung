"use client";

import * as React from "react";
import { Download, Image as ImageIcon, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/toast-provider";
import { slugifyVietnamese } from "@/lib/exportCsv";
import { toMonthYear } from "@/lib/finance/goalHelpers";
import {
  computeMonthlySummaryData,
  renderSummaryCardBlob,
} from "@/lib/summaryCard";
import type { GoalMilestoneRow, LedgerEntryRow } from "@/types/database";

interface SummaryCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goalName: string;
  goalCategoryLabel: string;
  coverImage: string;
  currentBalance: number;
  targetAmount: number;
  entries: LedgerEntryRow[];
  memberNames: Record<string, string>;
  milestones: GoalMilestoneRow[];
}

export function SummaryCardDialog({
  open,
  onOpenChange,
  goalName,
  goalCategoryLabel,
  coverImage,
  currentBalance,
  targetAmount,
  entries,
  memberNames,
  milestones,
}: SummaryCardDialogProps) {
  const toast = useToast();
  const [selectedMonth, setSelectedMonth] = React.useState(() =>
    toMonthYear(new Date())
  );
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [imageBlob, setImageBlob] = React.useState<Blob | null>(null);
  const [rendering, setRendering] = React.useState(false);
  const [renderError, setRenderError] = React.useState<string | null>(null);
  const [sharing, setSharing] = React.useState(false);

  const fileName = React.useMemo(
    () => `conest-bao-cao-${slugifyVietnamese(goalName)}-${selectedMonth}.png`,
    [goalName, selectedMonth]
  );

  React.useEffect(() => {
    if (!open) {
      return;
    }

    let cancelled = false;
    let localUrl: string | null = null;

    const generate = async () => {
      setRendering(true);
      setRenderError(null);
      try {
        const data = computeMonthlySummaryData({
          goalName,
          goalCategoryLabel,
          coverImage,
          monthYear: selectedMonth,
          currentBalance,
          targetAmount,
          entries,
          memberNames,
          milestones,
        });
        const blob = await renderSummaryCardBlob(data);
        if (cancelled) {
          return;
        }
        localUrl = URL.createObjectURL(blob);
        setImageBlob(blob);
        setPreviewUrl(localUrl);
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error
              ? err.message
              : "Chưa dựng được thẻ ảnh báo cáo."
          );
          setImageBlob(null);
          setPreviewUrl(null);
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    void generate();

    return () => {
      cancelled = true;
      if (localUrl) {
        URL.revokeObjectURL(localUrl);
      }
    };
  }, [
    open,
    selectedMonth,
    goalName,
    goalCategoryLabel,
    coverImage,
    currentBalance,
    targetAmount,
    entries,
    memberNames,
    milestones,
  ]);

  const handleDownload = () => {
    if (!imageBlob) {
      return;
    }
    const url = URL.createObjectURL(imageBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Đã tải ảnh báo cáo (.png)!");
  };

  const handleShare = async () => {
    if (!imageBlob || sharing) {
      return;
    }
    setSharing(true);
    try {
      const file = new File([imageBlob], fileName, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] }) &&
        typeof navigator.share === "function"
      ) {
        await navigator.share({
          files: [file],
          title: `Báo cáo quỹ ${goalName} — ${selectedMonth}`,
          text: `Tổng kết quỹ gia đình "${goalName}" tháng ${selectedMonth} trên CoNest.`,
        });
        return;
      }
      // Trình duyệt máy tính không hỗ trợ chia sẻ tệp -> tự động tải ảnh
      handleDownload();
      toast.info("Trình duyệt không hỗ trợ chia sẻ trực tiếp — đã tải ảnh về máy.");
    } catch (err) {
      // Bỏ qua khi người dùng bấm hủy bảng chia sẻ
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      handleDownload();
    } finally {
      setSharing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg sm:max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg flex items-center gap-2">
            <ImageIcon className="size-5 text-primary" />
            Thẻ ảnh báo cáo tháng
          </DialogTitle>
          <DialogDescription>
            Ảnh sắc nét tỷ lệ 4:5 (1080×1350) tối ưu gửi vào nhóm Zalo, Facebook
            hoặc Threads.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="summary-month" className="text-sm font-semibold">
              Chọn tháng tổng kết
            </Label>
            <input
              id="summary-month"
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedMonth(e.target.value);
                }
              }}
              className="h-10 rounded-xl border border-input bg-background px-3 text-sm font-semibold tabular-nums"
            />
          </div>

          <div className="relative mx-auto w-full max-w-[340px] aspect-[4/5] rounded-2xl border border-border bg-muted/40 overflow-hidden shadow-sm">
            {rendering ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-muted/60 animate-pulse p-4 text-center">
                <Loader2 className="size-6 animate-spin text-primary" />
                <span className="text-xs font-medium text-muted-foreground">
                  Đang dựng thẻ ảnh tổng kết...
                </span>
              </div>
            ) : renderError ? (
              <div className="absolute inset-0 flex items-center justify-center p-5 text-center text-sm text-destructive">
                {renderError}
              </div>
            ) : previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={`Thẻ ảnh báo cáo ${goalName} tháng ${selectedMonth}`}
                className="w-full h-full object-contain bg-white"
              />
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={rendering || !imageBlob}
              onClick={handleDownload}
              className="h-12 text-sm font-bold rounded-xl"
            >
              <Download className="size-4" />
              Tải ảnh (.png)
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={rendering || !imageBlob || sharing}
              onClick={handleShare}
              className="h-12 text-sm font-bold rounded-xl shadow-sm shadow-primary/25"
            >
              {sharing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Share2 className="size-4" />
              )}
              Chia sẻ ngay
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
