import { describe, expect, it } from "vitest";
import {
  computeMonthlySummaryData,
  formatMonthYearVN,
} from "../../summaryCard";

describe("summaryCard helpers", () => {
  it("formatMonthYearVN định dạng đúng MM/YYYY", () => {
    expect(formatMonthYearVN("2026-12")).toBe("Tháng 12/2026");
    expect(formatMonthYearVN("2027-01")).toBe("Tháng 01/2027");
  });

  it("computeMonthlySummaryData tổng hợp đúng tháng, tách CONTRIBUTION/INTEREST/EXPENSE và tìm cột mốc kế tiếp", () => {
    const data = computeMonthlySummaryData({
      goalName: "Xây nhà cho ba mẹ",
      goalCategoryLabel: "Xây nhà cho ba mẹ",
      coverImage: "/covers/house.png",
      monthYear: "2026-12",
      currentBalance: 320_000_000,
      targetAmount: 1_000_000_000,
      entries: [
        {
          user_id: "u1",
          amount: 5_000_000,
          entry_type: "CONTRIBUTION",
          status: "VERIFIED",
          transaction_date: "2026-12-05",
        },
        {
          user_id: "u1",
          amount: 3_000_000,
          entry_type: "CONTRIBUTION",
          status: "VERIFIED",
          transaction_date: "2026-12-20",
        },
        {
          user_id: "u2",
          amount: 4_500_000,
          entry_type: "CONTRIBUTION",
          status: "VERIFIED",
          transaction_date: "2026-12-10",
        },
        {
          user_id: "u1",
          amount: 500_000,
          entry_type: "INTEREST",
          status: "VERIFIED",
          transaction_date: "2026-12-28",
        },
        {
          user_id: "u1",
          amount: 1_000_000,
          entry_type: "EXPENSE",
          status: "VERIFIED",
          transaction_date: "2026-12-29",
        },
        // Bỏ qua PENDING và tháng khác
        {
          user_id: "u2",
          amount: 20_000_000,
          entry_type: "CONTRIBUTION",
          status: "PENDING",
          transaction_date: "2026-12-15",
        },
        {
          user_id: "u2",
          amount: 10_000_000,
          entry_type: "CONTRIBUTION",
          status: "VERIFIED",
          transaction_date: "2026-11-15",
        },
      ],
      memberNames: { u1: "Chị Hai", u2: "Út" },
      milestones: [
        { title: "Khởi động", target_amount: 250_000_000 },
        { title: "Đủ tiền móng", target_amount: 500_000_000 },
        { title: "Về đích", target_amount: 1_000_000_000 },
      ],
    });

    expect(data.monthLabel).toBe("Tháng 12/2026");
    expect(data.progressPercent).toBe(32);
    expect(data.monthContribution).toBe(12_500_000);
    expect(data.monthInterest).toBe(500_000);
    expect(data.monthExpense).toBe(1_000_000);
    expect(data.monthNetAdded).toBe(13_000_000);
    expect(data.contributors).toEqual([
      { userId: "u1", name: "Chị Hai", amount: 8_000_000 },
      { userId: "u2", name: "Út", amount: 4_500_000 },
    ]);
    expect(data.nextMilestone).toEqual({
      title: "Đủ tiền móng",
      targetAmount: 500_000_000,
      remaining: 180_000_000,
    });
  });

  it("trả về nextMilestone = null khi đã vượt mọi cột mốc", () => {
    const data = computeMonthlySummaryData({
      goalName: "Xe gia đình",
      goalCategoryLabel: "Sắm xe gia đình",
      coverImage: "/covers/car.png",
      monthYear: "2026-12",
      currentBalance: 800_000_000,
      targetAmount: 750_000_000,
      entries: [],
      memberNames: {},
      milestones: [{ title: "Về đích", target_amount: 750_000_000 }],
    });

    expect(data.nextMilestone).toBeNull();
    expect(data.contributors).toEqual([]);
    expect(data.monthNetAdded).toBe(0);
  });
});
