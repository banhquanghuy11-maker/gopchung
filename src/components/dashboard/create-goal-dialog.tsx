"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Landmark,
  Loader2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/money-input";
import { CoverPicker } from "@/components/goals/cover-picker";
import { useToast } from "@/components/toast-provider";
import { createGoalAction } from "@/app/goals/actions";
import { VIETNAM_BANKS, findBankByBin } from "@/lib/banks";
import type { DreamCategory } from "@/lib/dreams";

export function CreateGoalDialog({ fullWidth }: { fullWidth?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<DreamCategory>("house");
  const [coverImage, setCoverImage] = React.useState("/covers/house.png");
  const [targetAmount, setTargetAmount] = React.useState(1_100_000_000);
  const [description, setDescription] = React.useState("");
  const [showBankSection, setShowBankSection] = React.useState(false);
  const [bankBin, setBankBin] = React.useState("");
  const [bankAccountNo, setBankAccountNo] = React.useState("");
  const [bankAccountName, setBankAccountName] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>(
    {}
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});

    const bankInfo = findBankByBin(bankBin);

    const result = await createGoalAction({
      name,
      targetAmount,
      description,
      category,
      coverImage,
      inflationRate: 0,
      expectedYieldRate: 0,
      bankBin: bankBin || undefined,
      bankName: bankInfo?.name,
      bankAccountNo: bankAccountNo || undefined,
      bankAccountName: bankAccountName || undefined,
    });

    setSubmitting(false);

    if (result.status === "error") {
      const msg = result.message ?? "Không thể tạo quỹ mới.";
      setErrorMessage(msg);
      setFieldErrors(result.fieldErrors ?? {});
      toast.error(msg);
      return;
    }

    toast.success("Đã tạo quỹ gia đình mới!");
    setOpen(false);
    setName("");
    setCategory("house");
    setCoverImage("/covers/house.png");
    setTargetAmount(1_100_000_000);
    setDescription("");
    setShowBankSection(false);
    setBankBin("");
    setBankAccountNo("");
    setBankAccountName("");
    if (result.data?.goalId) {
      router.push(`/goals/${result.data.goalId}`);
    } else {
      router.refresh();
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setErrorMessage(null);
          setFieldErrors({});
        }
      }}
    >
      <DialogTrigger
        render={
          <Button
            size="lg"
            className={
              fullWidth
                ? "w-full h-12 px-3 sm:px-5 text-sm sm:text-base font-bold rounded-xl shadow-sm shadow-primary/25"
                : "h-12 px-5 text-base font-bold rounded-xl shadow-sm shadow-primary/25"
            }
          />
        }
      >
        <Plus className="size-5" />
        Tạo quỹ mới
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg sm:max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg">Tạo quỹ gia đình mới</DialogTitle>
          <DialogDescription>
            Chọn ảnh bìa ước mơ và điền thông tin ngắn gọn. Tạo xong sẽ có link
            mời 1 chạm gửi Zalo cho người nhà.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <CoverPicker
            category={category}
            coverImage={coverImage}
            applySuggestedOnSelect
            onChange={(next) => {
              setCategory(next.category);
              setCoverImage(next.coverImage);
              if (next.suggestedAmount) {
                setTargetAmount(next.suggestedAmount);
              }
            }}
          />

          <div className="space-y-1.5">
            <Label htmlFor="goal-name" className="text-sm font-semibold">
              Tên quỹ *
            </Label>
            <Input
              id="goal-name"
              required
              placeholder="Ví dụ: Xây nhà cho ba mẹ"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 text-base"
            />
            {fieldErrors.name && (
              <p className="text-xs text-destructive">{fieldErrors.name}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-target" className="text-sm font-semibold">
              Số tiền mục tiêu (VNĐ) *
            </Label>
            <MoneyInput
              id="goal-target"
              value={targetAmount}
              onChange={setTargetAmount}
              placeholder="1.100.000.000"
              preset="goal"
              className="h-11 text-base font-bold"
            />
            {fieldErrors.targetAmount && (
              <p className="text-xs text-destructive">
                {fieldErrors.targetAmount}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-desc" className="text-sm font-semibold">
              Mô tả ngắn (không bắt buộc)
            </Label>
            <Input
              id="goal-desc"
              placeholder="Ví dụ: 3 chị em cùng gom xây nhà ở quê"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="h-11 text-sm"
            />
          </div>

          {/* Mục thu gọn tùy chọn: Tài khoản ngân hàng giữ quỹ */}
          <div className="rounded-xl border border-border bg-muted/25 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBankSection((prev) => !prev)}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Landmark className="size-4 text-primary shrink-0" />
                <span>
                  Tài khoản ngân hàng giữ quỹ (để tạo mã QR cho cả nhà quét)
                </span>
              </span>
              {showBankSection ? (
                <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              )}
            </button>

            {showBankSection && (
              <div className="px-3.5 pb-3.5 pt-1 space-y-3 border-t border-border/60 bg-card">
                <div className="space-y-1">
                  <Label htmlFor="new-bank-bin" className="text-xs font-semibold">
                    Ngân hàng
                  </Label>
                  <select
                    id="new-bank-bin"
                    value={bankBin}
                    onChange={(e) => setBankBin(e.target.value)}
                    className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">-- Chọn ngân hàng --</option>
                    {VIETNAM_BANKS.map((bank) => (
                      <option key={bank.bin} value={bank.bin}>
                        {bank.name} ({bank.shortName})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.bankBin && (
                    <p className="text-xs text-destructive">
                      {fieldErrors.bankBin}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="new-bank-no" className="text-xs font-semibold">
                    Số tài khoản
                  </Label>
                  <Input
                    id="new-bank-no"
                    inputMode="numeric"
                    placeholder="Ví dụ: 0123456789"
                    value={bankAccountNo}
                    onChange={(e) => setBankAccountNo(e.target.value)}
                    className="h-10 tabular-nums"
                  />
                  {fieldErrors.bankAccountNo && (
                    <p className="text-xs text-destructive">
                      {fieldErrors.bankAccountNo}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label
                    htmlFor="new-bank-name"
                    className="text-xs font-semibold"
                  >
                    Tên chủ tài khoản (không dấu)
                  </Label>
                  <Input
                    id="new-bank-name"
                    placeholder="Ví dụ: NGUYEN VAN A"
                    value={bankAccountName}
                    onChange={(e) =>
                      setBankAccountName(e.target.value.toUpperCase())
                    }
                    className="h-10 uppercase"
                  />
                  {fieldErrors.bankAccountName && (
                    <p className="text-xs text-destructive">
                      {fieldErrors.bankAccountName}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={submitting}
              className="h-11"
            >
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 text-base font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Đang tạo...
                </>
              ) : (
                "Tạo quỹ"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
