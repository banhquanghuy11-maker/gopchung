import { describe, expect, it } from "vitest";
import {
  calculateMonthlyStreak,
  estimateDaysSaved,
  getMotivationInsight,
} from "../../motivation";

describe("motivation engine", () => {
  it("trả về null khi tone === 'off'", () => {
    const res = getMotivationInsight({
      context: "dashboard",
      tone: "off",
      now: new Date(2026, 11, 15, 9, 0),
    });
    expect(res).toBeNull();
  });

  it("ưu tiên nhắc ngày góp khi sắp đến / đúng ngày / quá hạn và chưa góp tháng này", () => {
    const upcoming = getMotivationInsight({
      context: "dashboard",
      tone: "warm",
      goalName: "Xây nhà",
      reminderDay: 18,
      hasContributedThisMonth: false,
      now: new Date(2026, 11, 15, 10, 0),
    });
    expect(upcoming?.category).toBe("reminder");
    expect(upcoming?.text).toContain("3 ngày");

    const dueToday = getMotivationInsight({
      context: "goal",
      tone: "practical",
      goalName: "Xây nhà",
      reminderDay: 15,
      hasContributedThisMonth: false,
      now: new Date(2026, 11, 15, 14, 0),
    });
    expect(dueToday?.category).toBe("reminder");
    expect(dueToday?.text).toContain("ngày 15");

    // Khi đã góp tháng này rồi thì không nhắc quá hạn nữa -> chuyển sang progress
    const alreadyDone = getMotivationInsight({
      context: "goal",
      tone: "warm",
      goalName: "Xây nhà",
      category: "house",
      progressPercent: 60,
      reminderDay: 5,
      hasContributedThisMonth: true,
      now: new Date(2026, 11, 15, 14, 0),
    });
    expect(alreadyDone?.category).toBe("progress");
  });

  it("tôn trọng hideAmounts khi ở mốc gần về đích (80-99%)", () => {
    const visible = getMotivationInsight({
      context: "goal",
      tone: "warm",
      progressPercent: 85,
      remainingAmount: 150_000_000,
      hasContributedThisMonth: true,
      hideAmounts: false,
      now: new Date(2026, 11, 15, 14, 0),
    });
    expect(visible?.text).toContain("150.000.000");

    const hidden = getMotivationInsight({
      context: "goal",
      tone: "warm",
      progressPercent: 85,
      remainingAmount: 150_000_000,
      hasContributedThisMonth: true,
      hideAmounts: true,
      now: new Date(2026, 11, 15, 14, 0),
    });
    expect(hidden?.text).not.toContain("150.000.000");
    expect(hidden?.text).toContain("•••");
  });

  it("gợi ý cuối tháng (ngày 26+) tạo ảnh tổng kết Zalo trên dashboard", () => {
    const endOfMonth = getMotivationInsight({
      context: "dashboard",
      tone: "warm",
      hasContributedThisMonth: true,
      now: new Date(2026, 11, 28, 15, 0),
    });
    expect(endOfMonth?.category).toBe("time");
    expect(endOfMonth?.text.toLowerCase()).toContain("zalo");
  });

  it("calculateMonthlyStreak xử lý đúng ranh giới năm T12 -> T1 và chấp nhận tháng hiện tại chưa góp", () => {
    const entries = [
      { amount: 1_000_000, status: "VERIFIED" as const, entry_type: "CONTRIBUTION" as const, transaction_date: "2027-01-03" },
      { amount: 1_000_000, status: "VERIFIED" as const, entry_type: "CONTRIBUTION" as const, transaction_date: "2026-12-10" },
      { amount: 1_000_000, status: "VERIFIED" as const, entry_type: "CONTRIBUTION" as const, transaction_date: "2026-11-10" },
      // Bỏ qua tiền lãi ở T10 -> chuỗi dừng ở 3 tháng
      { amount: 200_000, status: "VERIFIED" as const, entry_type: "INTEREST" as const, transaction_date: "2026-10-10" },
    ];
    expect(calculateMonthlyStreak(entries, new Date(2027, 0, 15))).toBe(3);

    // Chưa góp T2/2027 nhưng T1/2027 đã góp -> giữ nguyên streak 3
    expect(calculateMonthlyStreak(entries, new Date(2027, 1, 10))).toBe(3);

    // Đến T3/2027 vẫn chưa góp T2 -> streak về 0
    expect(calculateMonthlyStreak(entries, new Date(2027, 2, 10))).toBe(0);
  });

  it("estimateDaysSaved trả null khi tốc độ góp <= 0 và tính đúng khi > 0", () => {
    expect(estimateDaysSaved(5_000_000, 0)).toBeNull();
    expect(estimateDaysSaved(0, 10_000_000)).toBeNull();
    expect(estimateDaysSaved(5_000_000, -1)).toBeNull();
    // 10tr/tháng => ~333k/ngày -> 5tr rút ngắn ~15 ngày
    expect(estimateDaysSaved(5_000_000, 10_000_000)).toBe(15);
  });
});
