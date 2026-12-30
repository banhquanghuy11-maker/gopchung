import { describe, expect, it } from "vitest";
import { computeContributionBadges } from "../../badges";
import {
  buildDefaultMilestones,
  buildMonthlyReminderIcs,
} from "../../calendarReminder";
import {
  computeGoalFinancials,
  computeMonthlyGrowthAndForecast,
  computeVerifiedByMember,
} from "../goalHelpers";

describe("v1.4 financial logic (INTEREST & EXPENSE)", () => {
  it("computeGoalFinancials tính đúng CONTRIBUTION + INTEREST - EXPENSE và an toàn với dữ liệu WITHDRAWAL âm cũ", () => {
    const result = computeGoalFinancials([
      { amount: 10_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION" },
      { amount: 500_000, status: "VERIFIED", entry_type: "INTEREST" },
      { amount: 2_000_000, status: "VERIFIED", entry_type: "EXPENSE" },
      { amount: -1_000_000, status: "VERIFIED", type: "WITHDRAWAL" },
      { amount: 300_000, status: "VERIFIED", type: "INTEREST" },
      { amount: 50_000_000, status: "PENDING", entry_type: "CONTRIBUTION" },
      { amount: 20_000_000, status: "REJECTED", entry_type: "INTEREST" },
    ]);

    expect(result.totalContribution).toBe(10_000_000);
    expect(result.totalInterest).toBe(800_000);
    expect(result.totalExpense).toBe(3_000_000);
    expect(result.currentBalance).toBe(7_800_000);
  });

  it("computeVerifiedByMember chỉ cộng khoản CONTRIBUTION đã VERIFIED", () => {
    const byMember = computeVerifiedByMember([
      { user_id: "u1", amount: 5_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION" },
      { user_id: "u1", amount: 400_000, status: "VERIFIED", entry_type: "INTEREST" },
      { user_id: "u1", amount: 1_000_000, status: "VERIFIED", entry_type: "EXPENSE" },
      { user_id: "u2", amount: 3_000_000, status: "VERIFIED", type: "DEPOSIT" },
      { user_id: "u2", amount: 2_000_000, status: "PENDING", entry_type: "CONTRIBUTION" },
    ]);

    expect(byMember).toEqual({
      u1: 5_000_000,
      u2: 3_000_000,
    });
  });

  it("computeContributionBadges bỏ qua tiền lãi và khoản giải ngân", () => {
    const stats = computeContributionBadges({
      entries: [
        { amount: 4_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-10-05" },
        { amount: 20_000_000, status: "VERIFIED", entry_type: "INTEREST", transaction_date: "2026-11-05" },
        { amount: 2_000_000, status: "VERIFIED", entry_type: "EXPENSE", transaction_date: "2026-12-05" },
      ],
      isOwnerOfAnyGoal: false,
    });

    expect(stats.totalContributed).toBe(4_000_000);
    expect(stats.contributionCount).toBe(1);
    expect(stats.distinctMonthsCount).toBe(1);
    expect(stats.badges.map((b) => b.id)).toEqual(["first-brick"]);
  });
});

describe("v1.4 computeMonthlyGrowthAndForecast", () => {
  it("dựng đúng 6 tháng gần nhất (bỏ EXPENSE) và dự báo từ trung bình 3 tháng góp gần nhất", () => {
    const now = new Date(2026, 11, 15); // 2026-12-15
    const forecast = computeMonthlyGrowthAndForecast(
      [
        { amount: 2_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-08-10" },
        { amount: 6_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-10-10" },
        { amount: 9_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-11-10" },
        { amount: 15_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-12-10" },
        { amount: 500_000, status: "VERIFIED", entry_type: "INTEREST", transaction_date: "2026-12-12" },
        { amount: 5_000_000, status: "VERIFIED", entry_type: "EXPENSE", transaction_date: "2026-12-13" },
      ],
      100_000_000,
      40_000_000,
      now
    );

    expect(forecast.months).toHaveLength(6);
    expect(forecast.months[0].monthKey).toBe("2026-07");
    expect(forecast.months[5].monthKey).toBe("2026-12");
    expect(forecast.months[5].contribution).toBe(15_000_000);
    expect(forecast.months[5].interest).toBe(500_000);
    expect(forecast.months[5].total).toBe(15_500_000);

    // Trung bình 3 tháng góp gần nhất: (15 + 9 + 6) / 3 = 10tr/tháng -> còn 60tr => 6 tháng -> 06/2027
    expect(forecast.avgMonthlyPace).toBe(10_000_000);
    expect(forecast.monthsToTarget).toBe(6);
    expect(forecast.projectedMonthLabel).toBe("Tháng 06/2027");
  });

  it("trả về monthsToTarget = 0 khi đã đạt đủ mục tiêu", () => {
    const forecast = computeMonthlyGrowthAndForecast(
      [],
      50_000_000,
      55_000_000,
      new Date(2026, 11, 15)
    );
    expect(forecast.monthsToTarget).toBe(0);
  });

  it("trả về null khi chưa có dữ liệu đóng góp", () => {
    const forecast = computeMonthlyGrowthAndForecast(
      [],
      50_000_000,
      0,
      new Date(2026, 11, 15)
    );
    expect(forecast.avgMonthlyPace).toBe(0);
    expect(forecast.monthsToTarget).toBeNull();
    expect(forecast.projectedMonthLabel).toBeNull();
  });
});

describe("v1.4 calendarReminder helpers", () => {
  it("buildMonthlyReminderIcs sinh chuẩn RFC 5545 và chọn tháng tiếp theo khi đã qua ngày nhắc", () => {
    const ics = buildMonthlyReminderIcs({
      goalId: "goal-123",
      goalName: "Xây nhà, cho ba mẹ; 2027",
      goalUrl: "https://gopchung.vercel.app/goals/goal-123",
      reminderDay: 5,
      now: new Date(2026, 11, 15, 10, 0, 0),
    });

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270105\r\n");
    expect(ics).toContain("RRULE:FREQ=MONTHLY;BYMONTHDAY=5\r\n");
    expect(ics).toContain("SUMMARY:Góp quỹ gia đình: Xây nhà\\, cho ba mẹ\\; 2027\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("buildMonthlyReminderIcs clamp reminderDay vào khoảng 1..28", () => {
    const ics = buildMonthlyReminderIcs({
      goalId: "g1",
      goalName: "Xe",
      goalUrl: "https://example.com/g1",
      reminderDay: 31,
      now: new Date(2026, 11, 10),
    });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261228\r\n");
    expect(ics).toContain("RRULE:FREQ=MONTHLY;BYMONTHDAY=28\r\n");
  });

  it("buildDefaultMilestones tạo đúng 4 mốc 25/50/75/100% theo chủ đề", () => {
    const house = buildDefaultMilestones("house", 1_000_000_000);
    expect(house).toEqual([
      { title: "Khởi động", targetAmount: 250_000_000, sortOrder: 1 },
      { title: "Đủ tiền móng", targetAmount: 500_000_000, sortOrder: 2 },
      { title: "Xong phần thô", targetAmount: 750_000_000, sortOrder: 3 },
      { title: "Về đích", targetAmount: 1_000_000_000, sortOrder: 4 },
    ]);
  });
});
