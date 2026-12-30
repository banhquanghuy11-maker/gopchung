"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/money-input";
import { Money } from "@/components/PrivacyProvider";
import { SavingsInsight } from "@/components/SavingsInsight";
import { useToast } from "@/components/toast-provider";
import {
  createDailyExpenseAction,
  deleteDailyExpenseAction,
  savePersonalBudgetAction,
} from "@/app/budget/actions";
import type { DailyBudgetResult } from "@/lib/finance/calculateDailyBudget";
import { toISODateLocal } from "@/lib/finance/goalHelpers";
import { formatDateVN } from "@/lib/format";
import type { DailyExpenseRow } from "@/types/database";
import { cn } from "@/lib/utils";

interface SimpleBudgetViewProps {
  monthYear: string;
  initialIncome: number;
  initialFixed: number;
  goalCommitments: number;
  spentThisMonth: number;
  expenses: DailyExpenseRow[];
  budgetResult: DailyBudgetResult;
  firstGoalId?: string;
}

export function SimpleBudgetView({
  monthYear,
  initialIncome,
  initialFixed,
  goalCommitments,
  spentThisMonth,
  expenses,
  budgetResult,
  firstGoalId,
}: SimpleBudgetViewProps) {
  const router = useRouter();
  const toast = useToast();

  const [income, setIncome] = React.useState(initialIncome);
  const [fixed, setFixed] = React.useState(initialFixed);
  const [saving, setSaving] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [expAmount, setExpAmount] = React.useState(0);
  const [expNote, setExpNote] = React.useState("");
  const [addingExp, setAddingExp] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [expError, setExpError] = React.useState<string | null>(null);

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);

    const result = await savePersonalBudgetAction({
      monthYear,
      monthlyIncome: income,
      fixedExpenses: fixed,
    });

    setSaving(false);

    if (result.status === "error") {
      const msg = result.message ?? "Chưa lưu được. Vui lòng thử lại.";
      setSaveMessage({
        type: "error",
        text: msg,
      });
      toast.error(msg);
      return;
    }

    setSaveMessage({ type: "success", text: "Đã lưu!" });
    toast.success("Đã lưu thu nhập và chi phí cố định!");
    router.refresh();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addingExp) {
      return;
    }

    setAddingExp(true);
    setExpError(null);

    const result = await createDailyExpenseAction({
      amount: expAmount,
      category: "Khác",
      note: expNote,
      spentAt: toISODateLocal(new Date()),
    });

    setAddingExp(false);

    if (result.status === "error") {
      const msg = result.message ?? "Chưa thêm được khoản tiêu.";
      setExpError(msg);
      toast.error(msg);
      return;
    }

    setExpAmount(0);
    setExpNote("");
    toast.success("Đã ghi nhận khoản chi tiêu!");
    router.refresh();
  };

  const handleDelete = async (expenseId: string) => {
    setDeletingId(expenseId);
    const result = await deleteDailyExpenseAction({ expenseId });
    setDeletingId(null);
    if (result.status === "error") {
      toast.error(result.message ?? "Chưa xóa được khoản chi.");
      return;
    }
    toast.success("Đã xóa khoản chi tiêu.");
    router.refresh();
  };

  const hasBudgetSetup = initialIncome > 0;
  const spentRatio = !hasBudgetSetup
    ? 0
    : budgetResult.disposableMonthly <= 0
      ? budgetResult.status === "OVER_BUDGET"
        ? 100
        : 0
      : Math.min(
          100,
          Math.max(
            0,
            Math.round((spentThisMonth / budgetResult.disposableMonthly) * 100)
          )
        );

  const heroStatus = !hasBudgetSetup
    ? {
        numberColor: "text-foreground",
        barColor: "bg-primary",
        dotColor: "bg-muted-foreground",
        badgeText: "Chưa thiết lập",
        badgeColor: "text-muted-foreground",
      }
    : budgetResult.status === "SAFE"
      ? {
          numberColor: "text-primary",
          barColor: "bg-primary",
          dotColor: "bg-primary",
          badgeText: "Trong hạn mức",
          badgeColor: "text-primary",
        }
      : budgetResult.status === "WARNING"
        ? {
            numberColor: "text-[#9A702D] dark:text-accent-gold",
            barColor: "bg-accent-gold",
            dotColor: "bg-accent-gold",
            badgeText: "Sát hạn mức",
            badgeColor: "text-[#8A6325] dark:text-accent-gold",
          }
        : {
            numberColor: "text-destructive",
            barColor: "bg-destructive",
            dotColor: "bg-destructive",
            badgeText: "Vượt hạn mức",
            badgeColor: "text-destructive",
          };

  return (
    <div className="space-y-6">
      {/* Thẻ Hạn mức hôm nay còn lại kiểu sổ biên tập cao cấp */}
      <Card className="relative overflow-hidden rounded-2xl border border-border bg-card p-0 gap-0">
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-x-0 top-0 h-[2px]",
            heroStatus.barColor
          )}
        />
        <CardContent className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <Lock className="size-3 text-accent-gold shrink-0" />
              Chỉ mình bạn thấy
            </span>

            {hasBudgetSetup && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em]",
                  heroStatus.badgeColor
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 rounded-full", heroStatus.dotColor)}
                />
                {heroStatus.badgeText}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-medium text-muted-foreground">
              Hạn mức hôm nay còn lại
            </p>
            <p
              className={cn(
                "font-display text-4xl sm:text-5xl font-semibold tracking-[-0.02em] tabular-nums leading-none break-words",
                heroStatus.numberColor
              )}
            >
              {hasBudgetSetup ? (
                <Money amount={budgetResult.dailySafeLimit} />
              ) : (
                "—"
              )}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <div className="h-[4px] w-full rounded-full bg-muted overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  heroStatus.barColor
                )}
                style={{
                  width: `${hasBudgetSetup ? Math.max(spentRatio, budgetResult.status === "OVER_BUDGET" ? 100 : 0) : 0}%`,
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs sm:text-sm text-muted-foreground tabular-nums">
              {hasBudgetSetup ? (
                <>
                  <span>
                    Còn{" "}
                    <strong className="font-semibold text-foreground">
                      <Money amount={budgetResult.remainingForMonth} />
                    </strong>{" "}
                    cho {budgetResult.remainingDays} ngày nữa
                  </span>
                  <span>Đã dùng {spentRatio}% ngân sách tháng</span>
                </>
              ) : (
                <span>
                  Nhập thu nhập tháng bên dưới để tự động tính hạn mức mỗi ngày.
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <SavingsInsight
        context="budget"
        seed={`budget-${monthYear}`}
        budgetStatus={budgetResult.status}
        dailySafeLimit={budgetResult.dailySafeLimit}
        hasBudgetSetup={hasBudgetSetup}
      />

      {/* Ghi nhanh khoản chi + Sổ sao kê chi tiêu trong tháng */}
      <Card className="rounded-2xl p-0 gap-0 overflow-hidden">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="space-y-3.5">
            <div className="space-y-0.5">
              <h2 className="font-display text-lg sm:text-xl font-semibold text-foreground">
                Ghi nhanh khoản chi hôm nay
              </h2>
              <p className="text-xs text-muted-foreground">
                Chạm số tiền nhanh bên dưới và ghi trong 1 chạm.
              </p>
            </div>

            {expError && (
              <p className="text-xs text-destructive font-medium">{expError}</p>
            )}

            <form onSubmit={handleAddExpense} className="space-y-3">
              <MoneyInput
                aria-label="Số tiền tiêu"
                value={expAmount}
                onChange={setExpAmount}
                placeholder="35.000"
                preset="expense"
                showCompactHint={false}
                className="h-12 text-lg font-semibold"
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  aria-label="Ghi chú khoản tiêu"
                  placeholder="Ví dụ: Cơm trưa 35k, đổ xăng..."
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="h-12 sm:h-11 text-sm flex-1"
                />
                <Button
                  type="submit"
                  disabled={addingExp || expAmount < 1000}
                  className="w-full sm:w-auto h-12 sm:h-11 px-6 text-sm font-semibold rounded-xl shrink-0"
                >
                  {addingExp ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="size-4" />
                      Ghi khoản chi
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </CardContent>

        <div className="border-t border-border bg-muted/35 px-5 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm">
          <span className="font-semibold uppercase tracking-[0.08em] text-[11px] text-muted-foreground">
            Chi tiêu trong tháng ({expenses.length})
          </span>
          <span className="font-display text-base font-semibold text-foreground tabular-nums">
            <Money amount={spentThisMonth} />
          </span>
        </div>

        {expenses.length === 0 ? (
          <p className="py-10 px-5 text-center text-sm text-muted-foreground">
            Chưa có khoản chi nào trong tháng này.
          </p>
        ) : (
          <div className="divide-y divide-border/70">
            {expenses.map((item) => (
              <div
                key={item.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-muted/30 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-foreground truncate">
                    {item.note || "Khoản chi tiêu"}
                  </p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground tabular-nums">
                    {formatDateVN(String(item.spent_at).slice(0, 10))}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm sm:text-base font-semibold text-destructive tabular-nums">
                    <Money amount={Number(item.amount)} prefix="-" />
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Xóa khoản chi"
                    disabled={deletingId === item.id}
                    onClick={() => handleDelete(item.id)}
                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Thu chi cố định tháng hiện tại */}
      <Card className="rounded-2xl">
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="space-y-0.5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Thu chi cố định tháng {monthYear}
            </h2>
            <p className="text-xs text-muted-foreground">
              Dữ liệu cá nhân được bảo vệ riêng tư tuyệt đối, không chia sẻ với
              quỹ chung.
            </p>
          </div>

          <form onSubmit={handleSaveBudget} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="b-income" className="text-xs sm:text-sm font-semibold">
                  Thu nhập tháng này
                </Label>
                <MoneyInput
                  id="b-income"
                  value={income}
                  onChange={setIncome}
                  placeholder="15.000.000"
                  preset="fund"
                  showCompactHint={false}
                  className="h-11 text-base font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="b-fixed" className="text-xs sm:text-sm font-semibold">
                  Chi phí cố định (trọ, điện nước...)
                </Label>
                <MoneyInput
                  id="b-fixed"
                  value={fixed}
                  onChange={setFixed}
                  placeholder="5.000.000"
                  preset="fund"
                  showCompactHint={false}
                  className="h-11 text-base font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs sm:text-sm font-semibold">
                  Tiền góp quỹ tháng này
                </Label>
                <div className="h-11 rounded-xl border border-dashed border-accent-gold/55 bg-muted/45 px-3.5 flex items-center justify-between tabular-nums">
                  <span className="text-base font-semibold text-primary">
                    <Money amount={goalCommitments} />
                  </span>
                  {firstGoalId && (
                    <Link
                      href={`/goals/${firstGoalId}`}
                      className="text-xs font-semibold text-primary hover:underline underline-offset-2"
                    >
                      Sửa
                    </Link>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs sm:text-sm min-h-[1.25rem]">
                {saveMessage && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-semibold",
                      saveMessage.type === "success"
                        ? "text-primary"
                        : "text-destructive"
                    )}
                  >
                    {saveMessage.type === "success" ? (
                      <CheckCircle2 className="size-4" />
                    ) : (
                      <AlertCircle className="size-4" />
                    )}
                    {saveMessage.text}
                  </span>
                )}
              </div>

              <Button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto h-11 px-6 text-sm font-semibold rounded-xl"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    Lưu kế hoạch tháng
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
