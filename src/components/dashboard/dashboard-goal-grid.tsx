"use client";

import * as React from "react";
import Link from "next/link";
import { Archive, ArrowRight, Home } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GoalCoverBanner } from "@/components/goals/goal-cover-banner";
import { AnimatedMoney } from "@/components/AnimatedMoney";
import { Money } from "@/components/PrivacyProvider";
import { computeProgressPercent } from "@/lib/finance/goalHelpers";
import type { GoalMemberRole, GoalRow } from "@/types/database";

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
          <div className="mx-auto flex size-12 items-center justify-center rounded-xl border border-border bg-muted text-primary">
            <Home className="size-5" />
          </div>
          <p className="text-sm sm:text-base font-medium text-muted-foreground max-w-md mx-auto">
            {emptyLabel}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
      {items.map(({ goal, verified, pendingCount }) => {
        const target = Number(goal.target_amount);
        const percent = computeProgressPercent(verified, target);
        const clampedPercent = Math.min(100, Math.max(0, percent));

        return (
          <Link
            key={goal.id}
            href={`/goals/${goal.id}`}
            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
          >
            <Card className="h-full overflow-hidden rounded-2xl p-0 gap-0 border border-border bg-card transition-all duration-200 group-hover:border-primary/40">
              <GoalCoverBanner
                coverImage={goal.cover_image}
                category={goal.category}
                alt={goal.name}
                className="aspect-[16/9]"
              >
                <span className="absolute top-3 right-3 rounded-md border border-white/15 bg-[#111110]/60 px-2 py-0.5 text-xs font-semibold text-[#FAF8F4] backdrop-blur-xs tabular-nums">
                  {percent.toLocaleString("vi-VN")}%
                </span>

                <div className="absolute inset-x-0 bottom-0 p-4">
                  <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#FAF8F4] leading-tight line-clamp-1">
                    {goal.name}
                  </h3>
                </div>
              </GoalCoverBanner>

              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate tabular-nums">
                    <span className="font-display text-lg font-semibold text-foreground">
                      <AnimatedMoney amount={verified} />
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      / <Money amount={target} />
                    </span>
                  </p>

                  <div className="flex items-center gap-2 shrink-0">
                    {pendingCount > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A6325] dark:text-accent-gold tabular-nums">
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-accent-gold"
                        />
                        {pendingCount} chờ duyệt
                      </span>
                    ) : goal.status === "ARCHIVED" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                        <Archive className="size-3.5" />
                        Lưu trữ
                      </span>
                    ) : null}
                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>

                <div className="h-[3px] w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${clampedPercent}%` }}
                  />
                </div>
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
    <Tabs defaultValue="active" className="space-y-5">
      <div className="border-b border-border">
        <TabsList variant="line" className="h-auto p-0 gap-6">
          <TabsTrigger
            value="active"
            className="px-0 pb-3 pt-1 text-sm font-semibold data-active:text-primary after:bg-accent-gold group-data-horizontal/tabs:after:bottom-[-1px]"
          >
            Đang thực hiện ({activeItems.length})
          </TabsTrigger>
          <TabsTrigger
            value="archived"
            className="px-0 pb-3 pt-1 text-sm font-semibold data-active:text-primary after:bg-accent-gold group-data-horizontal/tabs:after:bottom-[-1px]"
          >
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
