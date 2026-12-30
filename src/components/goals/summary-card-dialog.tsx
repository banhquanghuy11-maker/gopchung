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
  type SummaryCardTheme,
} from "@/lib/summaryCard";
import type { GoalMilestoneRow, LedgerEntryRow } from "@/types/database";
import { cn } from "@/lib/utils";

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
  const [cardTheme, setCardTheme] = React.useState<SummaryCardTheme>("cream");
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
        const blob = await renderSummaryCardBlob(data, { theme: cardTheme });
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
    cardTheme,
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
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground tabular-nums"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Tông màu thẻ ảnh
            </span>
            <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted p-1">
              <button
                type="button"
                aria-pressed={cardTheme === "cream"}
                onClick={() => setCardTheme("cream")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  cardTheme === "cream"
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgba(22,22,20,0.06)]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full border border-[#B88A44] bg-[#FAF8F4]"
                />
                Kem ấm
              </button>
              <button
                type="button"
                aria-pressed={cardTheme === "forest"}
                onClick={() => setCardTheme("forest")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                  cardTheme === "forest"
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgba(22,22,20,0.06)]"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-full border border-[#D4A962] bg-[#134E3A]"
                />
                Xanh rừng
              </button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[340px] aspect-[4/5] rounded-2xl border border-border bg-muted/40 overflow-hidden">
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
                className="w-full h-full object-contain bg-card"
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
              className="h-11 text-sm font-medium rounded-xl"
            >
              <Download className="size-4" />
              Tải ảnh (.png)
            </Button>
            <Button
              type="button"
              size="lg"
              disabled={rendering || !imageBlob || sharing}
              onClick={handleShare}
              className="h-11 text-sm font-semibold rounded-xl"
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
