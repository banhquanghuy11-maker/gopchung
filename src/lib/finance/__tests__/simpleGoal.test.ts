import { describe, expect, it } from "vitest";
import {
  calculateQuickGoal,
  estimateMonthsRemaining,
  formatSimpleDuration,
} from "../simpleGoal";

describe("simpleGoal helpers", () => {
  it("estimateMonthsRemaining chia đơn giản và làm tròn lên", () => {
    // Còn 945tr, góp 15tr/tháng => 63 tháng (5 năm 3 tháng)
    expect(estimateMonthsRemaining(1_000_000_000, 55_000_000, 15_000_000)).toBe(63);
    // Đúng chia hết
    expect(estimateMonthsRemaining(100_000_000, 40_000_000, 20_000_000)).toBe(3);
    // Lẻ 1 đồng vẫn làm tròn lên 1 tháng
    expect(estimateMonthsRemaining(100_000_001, 0, 10_000_000)).toBe(11);
    // Đã đạt hoặc vượt mục tiêu
    expect(estimateMonthsRemaining(100_000_000, 100_000_000, 10_000_000)).toBe(0);
    expect(estimateMonthsRemaining(100_000_000, 120_000_000, 0)).toBe(0);
    // Chưa có mức góp
    expect(estimateMonthsRemaining(100_000_000, 0, 0)).toBeNull();
  });

  it("formatSimpleDuration hiển thị năm/tháng tự nhiên", () => {
    expect(formatSimpleDuration(0)).toBe("0 tháng");
    expect(formatSimpleDuration(7)).toBe("7 tháng");
    expect(formatSimpleDuration(12)).toBe("1 năm");
    expect(formatSimpleDuration(63)).toBe("5 năm 3 tháng");
  });

  it("calculateQuickGoal tính đúng thời gian và số tiền mỗi người/ngày", () => {
    const res = calculateQuickGoal(1_000_000_000, 3, 15_000_000);
    expect(res.monthsNeeded).toBe(67); // Math.ceil(1000/15) = 67
    expect(res.perPersonMonthly).toBe(5_000_000);
    expect(res.perPersonDaily).toBe(Math.round(5_000_000 / 30));

    const zeroPeople = calculateQuickGoal(100_000_000, 0, 10_000_000);
    expect(zeroPeople.perPersonMonthly).toBe(10_000_000);
  });
});
