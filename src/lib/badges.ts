import { resolveEntryType } from "@/lib/finance/goalHelpers";
import type { LedgerEntryRow } from "@/types/database";

export type BadgeId =
  | "first-brick"
  | "steady-rhythm"
  | "milestone-10m"
  | "milestone-50m"
  | "milestone-100m"
  | "founder";

export interface AchievementBadge {
  id: BadgeId;
  label: string;
  description: string;
  tone: "emerald" | "sky" | "amber" | "violet";
}

export interface ContributionStats {
  totalContributed: number;
  contributionCount: number;
  distinctMonthsCount: number;
  badges: AchievementBadge[];
}

/**
 * Tính thống kê cá nhân & huy hiệu thành tích từ các khoản Đã xác nhận (status = 'VERIFIED').
 * Pure function — không phụ thuộc React hay database.
 */
export function computeContributionBadges(params: {
  entries: Array<
    Pick<LedgerEntryRow, "amount" | "status" | "transaction_date"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >;
  isOwnerOfAnyGoal: boolean;
}): ContributionStats {
  // Chỉ tính các khoản CONTRIBUTION đã VERIFIED (không tính lãi tiết kiệm hay giải ngân chi quỹ).
  const verifiedEntries = params.entries.filter(
    (entry) =>
      entry.status === "VERIFIED" && resolveEntryType(entry) === "CONTRIBUTION"
  );

  let totalContributed = 0;
  const monthSet = new Set<string>();

  for (const entry of verifiedEntries) {
    totalContributed += Math.round(Number(entry.amount) || 0);
    const monthKey = String(entry.transaction_date).slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      monthSet.add(monthKey);
    }
  }

  const contributionCount = verifiedEntries.length;
  const distinctMonthsCount = monthSet.size;
  const badges: AchievementBadge[] = [];

  if (contributionCount >= 1) {
    badges.push({
      id: "first-brick",
      label: "Viên gạch đầu tiên",
      description: "Đã có ít nhất 1 khoản đóng góp được xác nhận.",
      tone: "emerald",
    });
  }

  if (distinctMonthsCount >= 3) {
    badges.push({
      id: "steady-rhythm",
      label: "Đều đặn giữ nhịp",
      description: "Có đóng góp trong ít nhất 3 tháng khác nhau.",
      tone: "sky",
    });
  }

  if (totalContributed >= 100_000_000) {
    badges.push({
      id: "milestone-100m",
      label: "Cột mốc 100 triệu",
      description: "Tổng tiền đã xác nhận đạt từ 100.000.000 ₫.",
      tone: "amber",
    });
  } else if (totalContributed >= 50_000_000) {
    badges.push({
      id: "milestone-50m",
      label: "Cột mốc 50 triệu",
      description: "Tổng tiền đã xác nhận đạt từ 50.000.000 ₫.",
      tone: "amber",
    });
  } else if (totalContributed >= 10_000_000) {
    badges.push({
      id: "milestone-10m",
      label: "Cột mốc 10 triệu",
      description: "Tổng tiền đã xác nhận đạt từ 10.000.000 ₫.",
      tone: "amber",
    });
  }

  if (params.isOwnerOfAnyGoal) {
    badges.push({
      id: "founder",
      label: "Người khởi xướng",
      description: "Là Trưởng quỹ dẫn dắt ít nhất 1 mục tiêu chung.",
      tone: "violet",
    });
  }

  return {
    totalContributed,
    contributionCount,
    distinctMonthsCount,
    badges,
  };
}
