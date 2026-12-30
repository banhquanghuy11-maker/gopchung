"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ArrowRight, Home } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GoalCoverBanner } from "@/components/goals/goal-cover-banner";
import { AnimatedMoney } from "@/components/AnimatedMoney";
import { Money } from "@/components/PrivacyProvider";
import { getDreamByCategory } from "@/lib/dreams";
import { computeProgressPercent } from "@/lib/finance/goalHelpers";
import {
  ROLE_LABELS,
  type GoalMemberRole,
  type GoalRow,
} from "@/types/database";

export interface DashboardGoalCardItem {
  goal: GoalRow;
  role: GoalMemberRole;
  verified: number;
  pendingCount: number;
}

interface DashboardGoalGridProps {
  items: DashboardGoalCardItem[];
}

function GoalCards({
  items,
  emptyLabel,
}: {
  items: DashboardGoalCardItem[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return (
      <Card className="border-dashed shadow-none bg-card/70 rounded-2xl">
        <CardContent className="py-12 px-5 text-center space-y-3">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Home className="size-7" />
          </div>
          <p className="text-base font-bold text-foreground">{emptyLabel}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {items.map(({ goal, role, verified, pendingCount }) => {
        const target = Number(goal.target_amount);
        const percent = computeProgressPercent(verified, target);
        const clampedPercent = Math.min(100, Math.max(0, percent));
        const dream = getDreamByCategory(goal.category);

        return (
          <Link
            key={goal.id}
            href={`/goals/${goal.id}`}
            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
          >
            <Card className="h-full overflow-hidden rounded-2xl p-0 gap-0 shadow-sm transition-all duration-200 group-hover:-translate-y-0.5 group-hover:ring-primary/40 group-hover:shadow-md">
              <GoalCoverBanner
                coverImage={goal.cover_image}
                category={goal.category}
                alt={goal.name}
                className="aspect-[16/9]"
              >
                <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge className="bg-white/92 text-slate-900 border-0 backdrop-blur-xs text-xs font-semibold shadow-xs">
                      {dream.shortLabel}
                    </Badge>
                    <Badge
                      variant={role === "OWNER" ? "default" : "secondary"}
                      className="text-xs font-semibold shadow-xs"
                    >
                      {ROLE_LABELS[role]}
                    </Badge>
                  </div>
                  {pendingCount > 0 && (
                    <Badge className="bg-amber-400 text-amber-950 border-0 text-xs font-bold shadow-xs">
                      {pendingCount} chờ xác nhận
                    </Badge>
                  )}
                </div>

                <div className="absolute bottom-3 left-4 right-4 space-y-2">
                  <div className="flex items-end justify-between gap-2">
                    <h3 className="text-xl font-bold text-white leading-tight drop-shadow-sm line-clamp-1">
                      {goal.name}
                    </h3>
                    <span className="text-sm font-bold text-white tabular-nums shrink-0 drop-shadow-sm">
                      {percent.toLocaleString("vi-VN")}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-white/30 backdrop-blur-xs overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${clampedPercent}%` }}
                    />
                  </div>
                </div>
              </GoalCoverBanner>

              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0 tabular-nums">
                  <p className="text-lg font-bold text-primary truncate">
                    <AnimatedMoney amount={verified} />
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Mục tiêu <Money amount={target} />
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary shrink-0 group-hover:translate-x-0.5 transition-transform">
                  {goal.status === "ARCHIVED" ? (
                    <>
                      <Archive className="size-4" />
                      Xem lại
                    </>
                  ) : (
                    <>
                      Mở quỹ
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </span>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export function DashboardGoalGrid({ items }: DashboardGoalGridProps) {
  const activeItems = items.filter((i) => i.goal.status !== "ARCHIVED");
  const archivedItems = items.filter((i) => i.goal.status === "ARCHIVED");

  return (
    <Tabs defaultValue="active" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="h-11 sm:h-10 p-1 w-full sm:w-auto">
          <TabsTrigger value="active" className="flex-1 sm:flex-none px-4 text-sm font-semibold">
            Đang thực hiện ({activeItems.length})
          </TabsTrigger>
          <TabsTrigger value="archived" className="flex-1 sm:flex-none px-4 text-sm font-semibold">
            Đã lưu trữ ({archivedItems.length})
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="active" className="mt-0">
        <GoalCards
          items={activeItems}
          emptyLabel="Chưa có quỹ nào đang thực hiện. Bấm Tạo quỹ mới hoặc Nhập mã vào quỹ nhé."
        />
      </TabsContent>

      <TabsContent value="archived" className="mt-0">
        <GoalCards
          items={archivedItems}
          emptyLabel="Chưa có quỹ nào được lưu trữ."
        />
      </TabsContent>
    </Tabs>
  );
}
