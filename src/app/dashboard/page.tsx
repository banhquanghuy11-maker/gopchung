import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, ArrowRight, Home } from "lucide-react";
import { AppNav } from "@/components/app-nav";
import { CreateGoalDialog } from "@/components/dashboard/create-goal-dialog";
import { JoinGoalDialog } from "@/components/dashboard/join-goal-dialog";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  computeProgressPercent,
  computeVerifiedBalance,
} from "@/lib/finance/goalHelpers";
import { formatVND } from "@/lib/format";
import {
  ROLE_LABELS,
  type GoalMemberRole,
  type GoalRow,
  type LedgerEntryRow,
} from "@/types/database";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Quỹ gia đình",
};

function DashboardSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="h-16 border-b border-border bg-background/80" />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 space-y-6 animate-pulse">
        <div className="h-24 rounded-2xl bg-muted/60" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-44 rounded-2xl bg-muted/60" />
          <div className="h-44 rounded-2xl bg-muted/60" />
        </div>
      </main>
    </div>
  );
}

async function DashboardContent() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const displayName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    user.email ||
    "bạn";

  const { data: memberships, error: membershipError } = await supabase
    .from("goal_members")
    .select("goal_id, role")
    .eq("user_id", user.id);

  const roleByGoalId = new Map<string, GoalMemberRole>();
  const goalIds: string[] = [];

  for (const row of memberships ?? []) {
    roleByGoalId.set(row.goal_id, row.role as GoalMemberRole);
    goalIds.push(row.goal_id);
  }

  let goals: GoalRow[] = [];
  const verifiedByGoal = new Map<string, number>();
  const pendingCountByGoal = new Map<string, number>();
  let queryError: string | null = membershipError?.message ?? null;

  if (goalIds.length > 0) {
    const [{ data: goalData, error: gError }, { data: ledgerData, error: lError }] =
      await Promise.all([
        supabase
          .from("goals")
          .select(
            "id, name, description, target_amount, inflation_rate, expected_yield_rate, start_date, invite_code, status, created_by, bank_bin, bank_name, bank_account_no, bank_account_name"
          )
          .in("id", goalIds)
          .order("start_date", { ascending: false }),
        supabase
          .from("ledger_entries")
          .select("goal_id, amount, status")
          .in("goal_id", goalIds),
      ]);

    if (gError) {
      queryError = gError.message;
    } else {
      goals = (goalData ?? []) as GoalRow[];
    }

    if (!lError && ledgerData) {
      const grouped = new Map<
        string,
        Array<Pick<LedgerEntryRow, "amount" | "status">>
      >();
      for (const entry of ledgerData) {
        const list = grouped.get(entry.goal_id) ?? [];
        list.push({ amount: Number(entry.amount), status: entry.status });
        grouped.set(entry.goal_id, list);

        if (entry.status === "PENDING") {
          pendingCountByGoal.set(
            entry.goal_id,
            (pendingCountByGoal.get(entry.goal_id) ?? 0) + 1
          );
        }
      }
      for (const [gId, entries] of grouped.entries()) {
        verifiedByGoal.set(gId, computeVerifiedBalance(entries));
      }
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav displayName={displayName} />

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 pb-24 md:pb-10 space-y-6">
        {/* Lời chào + 2 nút lớn */}
        <section className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Chào {displayName}
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground">
              Chọn một quỹ để xem ai đã góp bao nhiêu, hoặc tạo quỹ mới cho cả
              nhà.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            <CreateGoalDialog fullWidth />
            <JoinGoalDialog fullWidth />
          </div>
        </section>

        {queryError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive flex items-start gap-2.5">
            <AlertCircle className="size-4 shrink-0 mt-0.5" />
            <span>Không tải được danh sách quỹ: {queryError}</span>
          </div>
        )}

        {/* Danh sách quỹ */}
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-foreground">
            Quỹ bạn đang tham gia ({goals.length})
          </h2>

          {goals.length === 0 ? (
            <Card className="border-dashed shadow-none bg-card/70">
              <CardContent className="py-12 px-5 text-center space-y-3">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Home className="size-7" />
                </div>
                <p className="text-lg font-bold text-foreground">
                  Chưa có quỹ nào
                </p>
                <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                  Bấm <strong>Tạo quỹ mới</strong> để lập quỹ đầu tiên, hoặc{" "}
                  <strong>Nhập mã vào quỹ</strong> nếu người nhà đã gửi mã.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((goal) => {
                const role = roleByGoalId.get(goal.id) ?? "MEMBER";
                const verified = verifiedByGoal.get(goal.id) ?? 0;
                const target = Number(goal.target_amount);
                const pendingCount = pendingCountByGoal.get(goal.id) ?? 0;
                const percent = computeProgressPercent(verified, target);
                const clampedPercent = Math.min(100, Math.max(0, percent));

                return (
                  <Link
                    key={goal.id}
                    href={`/goals/${goal.id}`}
                    className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
                  >
                    <Card className="h-full rounded-2xl shadow-sm transition-all group-hover:ring-primary/40 group-hover:shadow-md">
                      <CardHeader className="pb-2 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge
                            variant={role === "OWNER" ? "default" : "secondary"}
                            className="text-xs font-semibold"
                          >
                            {ROLE_LABELS[role]}
                          </Badge>
                          {pendingCount > 0 && (
                            <Badge className="bg-amber-100 text-amber-900 border border-amber-300 text-xs font-semibold">
                              {pendingCount} khoản chờ xác nhận
                            </Badge>
                          )}
                        </div>
                        <CardTitle className="text-xl font-bold group-hover:text-primary transition-colors">
                          {goal.name}
                        </CardTitle>
                      </CardHeader>

                      <CardContent className="space-y-3">
                        <div className="space-y-1.5 tabular-nums">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-2xl font-bold text-primary">
                              {formatVND(verified)}
                            </span>
                            <span className="text-sm font-bold text-foreground">
                              {percent.toLocaleString("vi-VN")}%
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            trên mục tiêu{" "}
                            <strong className="text-foreground">
                              {formatVND(target)}
                            </strong>
                          </p>
                        </div>

                        <div className="h-3.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all duration-300"
                            style={{ width: `${clampedPercent}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-end text-sm font-semibold text-primary pt-1">
                          Mở quỹ
                          <ArrowRight className="size-4 ml-1 group-hover:translate-x-0.5 transition-transform" />
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
