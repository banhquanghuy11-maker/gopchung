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
  const heroTone = !hasBudgetSetup
    ? {
        card: "ring-border bg-card",
        text: "text-foreground",
      }
    : budgetResult.status === "SAFE"
      ? {
          card: "ring-emerald-300 dark:ring-emerald-800 bg-gradient-to-br from-emerald-50 via-card to-card dark:from-emerald-950/50 dark:via-slate-900 dark:to-slate-900",
          text: "text-emerald-700 dark:text-emerald-400",
        }
      : budgetResult.status === "WARNING"
        ? {
            card: "ring-amber-300 dark:ring-amber-800 bg-gradient-to-br from-amber-50 via-card to-card dark:from-amber-950/50 dark:via-slate-900 dark:to-slate-900",
            text: "text-amber-700 dark:text-amber-400",
          }
        : {
            card: "ring-rose-300 dark:ring-rose-800 bg-gradient-to-br from-rose-50 via-card to-card dark:from-rose-950/50 dark:via-slate-900 dark:to-slate-900",
            text: "text-rose-700 dark:text-rose-400",
          };

  return (
    <div className="space-y-5">
      {/* Thẻ nổi bật nhất: Hôm nay bạn được tiêu */}
      <Card className={cn("rounded-2xl border-0 ring-1 shadow-sm", heroTone.card)}>
        <CardContent className="p-5 sm:p-6 text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Lock className="size-3" />
            Chỉ mình bạn thấy thông tin này
          </div>

          <p className="text-sm sm:text-base font-semibold text-muted-foreground pt-1">
            Hôm nay bạn được tiêu:
          </p>
          <p
            className={cn(
              "text-3xl sm:text-5xl font-bold tracking-tight tabular-nums break-words",
              heroTone.text
            )}
          >
            {hasBudgetSetup ? <Money amount={budgetResult.dailySafeLimit} /> : "—"}
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground tabular-nums">
            {hasBudgetSetup ? (
              <>
                Còn <Money amount={budgetResult.remainingForMonth} /> cho{" "}
                {budgetResult.remainingDays} ngày nữa trong tháng
              </>
            ) : (
              "Nhập thu nhập tháng bên dưới để tính ngay."
            )}
          </p>
        </CardContent>
      </Card>

      <SavingsInsight
        context="budget"
        seed={`budget-${monthYear}`}
        budgetStatus={budgetResult.status}
        dailySafeLimit={budgetResult.dailySafeLimit}
        hasBudgetSetup={hasBudgetSetup}
      />

      {/* 3 ô đơn giản cho tháng hiện tại */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5 space-y-4">
          <h2 className="text-base font-bold text-foreground">
            Thu chi cố định tháng {monthYear}
          </h2>

          <form onSubmit={handleSaveBudget} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="b-income" className="text-sm font-semibold">
                  Thu nhập tháng này
                </Label>
                <MoneyInput
                  id="b-income"
                  value={income}
                  onChange={setIncome}
                  placeholder="15.000.000"
                  preset="fund"
                  showCompactHint={false}
                  className="h-11 text-base font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="b-fixed" className="text-sm font-semibold">
                  Chi phí cố định (trọ, điện nước...)
                </Label>
                <MoneyInput
                  id="b-fixed"
                  value={fixed}
                  onChange={setFixed}
                  placeholder="5.000.000"
                  preset="fund"
                  showCompactHint={false}
                  className="h-11 text-base font-bold"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-sm font-semibold">
                  Tiền góp quỹ tháng này
                </Label>
                <div className="h-11 rounded-lg border border-dashed border-primary/40 bg-primary/5 px-3 flex items-center justify-between tabular-nums">
                  <span className="text-base font-bold text-primary">
                    <Money amount={goalCommitments} />
                  </span>
                  {firstGoalId && (
                    <Link
                      href={`/goals/${firstGoalId}`}
                      className="text-xs font-semibold text-primary underline underline-offset-2"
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
                className="w-full sm:w-auto h-11 px-6 text-sm font-bold rounded-xl"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    Lưu
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Ghi nhanh khoản tiêu hôm nay + Danh sách đã tiêu trong tháng */}
      <Card className="rounded-2xl shadow-sm">
        <CardContent className="p-5 space-y-5">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-foreground">
              Ghi nhanh khoản tiêu hôm nay
            </h2>

            {expError && (
              <p className="text-xs text-destructive font-medium">{expError}</p>
            )}

            <form
              onSubmit={handleAddExpense}
              className="space-y-3"
            >
              <MoneyInput
                aria-label="Số tiền tiêu"
                value={expAmount}
                onChange={setExpAmount}
                placeholder="35.000"
                preset="expense"
                showCompactHint={false}
                className="h-11 text-base font-bold"
              />
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Input
                  aria-label="Ghi chú khoản tiêu"
                  placeholder="Ví dụ: Cơm trưa 35k, đổ xăng..."
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="h-11 text-sm flex-1"
                />
                <Button
                  type="submit"
                  disabled={addingExp || expAmount < 1000}
                  className="w-full sm:w-auto h-11 px-6 text-sm font-bold rounded-xl shrink-0"
                >
                  {addingExp ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="size-4" />
                      Ghi
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-foreground">
                Đã tiêu trong tháng ({expenses.length})
              </span>
              <span className="font-bold text-foreground tabular-nums">
                <Money amount={spentThisMonth} />
              </span>
            </div>

            {expenses.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Chưa có khoản tiêu nào trong tháng này.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {expenses.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {item.note || "Khoản chi tiêu"}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {formatDateVN(String(item.spent_at).slice(0, 10))}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-bold text-foreground tabular-nums">
                        <Money amount={Number(item.amount)} prefix="−" />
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
