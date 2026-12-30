import { describe, expect, it } from "vitest";
import { computeContributionBadges } from "../../badges";

describe("computeContributionBadges", () => {
  it("trả về 0 và không có huy hiệu khi chưa có khoản xác nhận nào", () => {
    const stats = computeContributionBadges({
      entries: [
        { amount: 5_000_000, status: "PENDING", transaction_date: "2026-10-01" },
        { amount: 15_000_000, status: "REJECTED", transaction_date: "2026-11-01" },
      ],
      isOwnerOfAnyGoal: false,
    });

    expect(stats.totalContributed).toBe(0);
    expect(stats.contributionCount).toBe(0);
    expect(stats.distinctMonthsCount).toBe(0);
    expect(stats.badges).toEqual([]);
  });

  it("trao huy hiệu Viên gạch đầu tiên và Người khởi xướng đúng điều kiện", () => {
    const stats = computeContributionBadges({
      entries: [
        { amount: 2_000_000, status: "VERIFIED", transaction_date: "2026-12-01" },
        { amount: 3_000_000, status: "VERIFIED", transaction_date: "2026-12-15" },
      ],
      isOwnerOfAnyGoal: true,
    });

    expect(stats.totalContributed).toBe(5_000_000);
    expect(stats.contributionCount).toBe(2);
    expect(stats.distinctMonthsCount).toBe(1);
    expect(stats.badges.map((b) => b.id)).toEqual(["first-brick", "founder"]);
  });

  it("trao Đều đặn giữ nhịp khi góp đủ 3 tháng khác nhau và cột mốc 10 triệu", () => {
    const stats = computeContributionBadges({
      entries: [
        { amount: 3_500_000, status: "VERIFIED", transaction_date: "2026-10-05" },
        { amount: 3_500_000, status: "VERIFIED", transaction_date: "2026-11-05" },
        { amount: 3_500_000, status: "VERIFIED", transaction_date: "2026-12-05" },
      ],
      isOwnerOfAnyGoal: false,
    });

    expect(stats.totalContributed).toBe(10_500_000);
    expect(stats.distinctMonthsCount).toBe(3);
    expect(stats.badges.map((b) => b.id)).toEqual([
      "first-brick",
      "steady-rhythm",
      "milestone-10m",
    ]);
  });

  it("nâng cấp cột mốc cao nhất 50 triệu và 100 triệu chính xác", () => {
    const m50 = computeContributionBadges({
      entries: [
        { amount: 50_000_000, status: "VERIFIED", transaction_date: "2026-12-01" },
      ],
      isOwnerOfAnyGoal: false,
    });
    expect(m50.badges.map((b) => b.id)).toEqual([
      "first-brick",
      "milestone-50m",
    ]);

    const m100 = computeContributionBadges({
      entries: [
        { amount: 60_000_000, status: "VERIFIED", transaction_date: "2026-10-01" },
        { amount: 45_000_000, status: "VERIFIED", transaction_date: "2026-11-01" },
        { amount: 5_000_000, status: "VERIFIED", transaction_date: "2026-12-01" },
      ],
      isOwnerOfAnyGoal: true,
    });
    expect(m100.totalContributed).toBe(110_000_000);
    expect(m100.badges.map((b) => b.id)).toEqual([
      "first-brick",
      "steady-rhythm",
      "milestone-100m",
      "founder",
    ]);
  });
});
