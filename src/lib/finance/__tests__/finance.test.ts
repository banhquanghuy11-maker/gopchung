import { describe, expect, it } from "vitest";
import { simulateGoal } from "../simulateGoal";
import { calculateDailyBudget } from "../calculateDailyBudget";
import { THREE_SISTERS_HOUSE_PRESET } from "../presets";
import {
  formatCompactVND,
  formatDateVN,
  formatDurationMonths,
  formatMonthYearVN,
  formatNumberVN,
  formatVND,
  parseVNDInput,
} from "../../format";

describe("simulateGoal", () => {
  it("tính đúng kịch bản 3 chị em xây nhà 1,1 tỷ theo nhiều giai đoạn", () => {
    const result = simulateGoal({
      targetAmount: THREE_SISTERS_HOUSE_PRESET.targetAmount,
      initialBalance: THREE_SISTERS_HOUSE_PRESET.initialBalance,
      annualInflationRate: 5.0,
      annualYieldRate: 5.5,
      startDate: "2027-01-01",
      members: THREE_SISTERS_HOUSE_PRESET.members,
    });

    expect(result.achievable).toBe(true);
    expect(result.monthsToGoal).not.toBeNull();
    expect(result.monthsToGoal!).toBeGreaterThan(24);
    expect(result.monthsToGoal!).toBeLessThan(360);
    expect(result.projectedCompletionDate).toBe(
      result.timeline[result.timeline.length - 1].date
    );
    expect(result.timeline.length).toBe(result.monthsToGoal);

    // Kiểm tra tổng đóng góp tháng ở giai đoạn 1 (tháng 1–24) và giai đoạn 2 (tháng 25+)
    for (let i = 0; i < 24; i++) {
      expect(result.timeline[i].monthlyContribution).toBe(8_000_000);
    }
    for (let i = 24; i < result.timeline.length; i++) {
      expect(result.timeline[i].monthlyContribution).toBe(14_500_000);
    }

    // Kiểm tra bất biến số dư và điều kiện dừng
    expect(result.finalBalance).toBe(result.totalPrincipal + result.totalInterest);
    expect(result.finalBalance).toBeGreaterThanOrEqual(result.finalAdjustedTarget);
    expect(result.finalAdjustedTarget).toBeGreaterThan(1_100_000_000);
    expect(result.totalInterest).toBeGreaterThan(0);

    const prevPoint = result.timeline[result.timeline.length - 2];
    expect(prevPoint.balance).toBeLessThan(prevPoint.adjustedTarget);

    // Kiểm tra đối chiếu công thức độc lập từng tháng
    let expectedBalance = 0;
    let expectedPrincipal = 0;
    let expectedInterest = 0;
    for (let m = 1; m <= result.monthsToGoal!; m++) {
      const contrib = m <= 24 ? 8_000_000 : 14_500_000;
      const interest = Math.round(expectedBalance * (5.5 / 100 / 12));
      expectedBalance += interest + contrib;
      expectedPrincipal += contrib;
      expectedInterest += interest;
      const expectedTarget = Math.round(
        1_100_000_000 * Math.pow(1 + 5.0 / 100 / 12, m)
      );

      const snapshot = result.timeline[m - 1];
      expect(snapshot.month).toBe(m);
      expect(snapshot.monthlyInterest).toBe(interest);
      expect(snapshot.balance).toBe(expectedBalance);
      expect(snapshot.totalPrincipal).toBe(expectedPrincipal);
      expect(snapshot.totalInterest).toBe(expectedInterest);
      expect(snapshot.adjustedTarget).toBe(expectedTarget);
    }
  });

  it("trả về không khả thi khi không đủ góp trong 30 năm (360 tháng)", () => {
    const result = simulateGoal({
      targetAmount: 5_000_000_000,
      initialBalance: 0,
      annualInflationRate: 5.0,
      annualYieldRate: 3.0,
      startDate: "2027-01-01",
      members: [
        {
          name: "Người góp ít",
          phases: [{ startMonth: 1, endMonth: null, monthlyAmount: 1_000_000 }],
        },
      ],
    });

    expect(result.achievable).toBe(false);
    expect(result.monthsToGoal).toBeNull();
    expect(result.projectedCompletionDate).toBeNull();
    expect(result.timeline).toHaveLength(360);
    expect(result.finalBalance).toBeLessThan(result.finalAdjustedTarget);
    expect(result.totalPrincipal).toBe(360_000_000);
    expect(result.finalBalance).toBe(result.totalPrincipal + result.totalInterest);
  });

  it("trả về không khả thi khi không có đóng góp và số dư đầu kỳ bằng 0", () => {
    const result = simulateGoal({
      targetAmount: 500_000_000,
      annualInflationRate: 4.0,
      annualYieldRate: 6.0,
      startDate: "2027-01-01",
      members: [],
    });

    expect(result.achievable).toBe(false);
    expect(result.monthsToGoal).toBeNull();
    expect(result.finalBalance).toBe(0);
    expect(result.totalInterest).toBe(0);
    expect(result.totalPrincipal).toBe(0);
  });

  it("hỗ trợ số dư ban đầu đủ đạt mục tiêu ngay tháng đầu tiên", () => {
    const result = simulateGoal({
      targetAmount: 100_000_000,
      initialBalance: 120_000_000,
      annualInflationRate: 5.0,
      annualYieldRate: 6.0,
      startDate: "2027-01-15",
      members: [],
    });

    expect(result.achievable).toBe(true);
    expect(result.monthsToGoal).toBe(1);
    expect(result.projectedCompletionDate).toBe("2027-02-15");
    expect(result.totalPrincipal).toBe(120_000_000);
    expect(result.totalInterest).toBe(Math.round(120_000_000 * (6 / 100 / 12)));
    expect(result.finalBalance).toBe(120_600_000);
    expect(result.timeline[0].dateLabel).toBe("02/2027");
  });

  it("xử lý chính xác khoảng nghỉ giữa các giai đoạn đóng góp", () => {
    const result = simulateGoal({
      targetAmount: 100_000_000,
      annualInflationRate: 0,
      annualYieldRate: 0,
      startDate: "2027-01-01",
      members: [
        {
          name: "An",
          phases: [
            { startMonth: 1, endMonth: 2, monthlyAmount: 10_000_000 },
            // tháng 3 và 4 tạm nghỉ góp
            { startMonth: 5, endMonth: null, monthlyAmount: 20_000_000 },
          ],
        },
      ],
    });

    expect(result.timeline[0].monthlyContribution).toBe(10_000_000);
    expect(result.timeline[1].monthlyContribution).toBe(10_000_000);
    expect(result.timeline[2].monthlyContribution).toBe(0);
    expect(result.timeline[3].monthlyContribution).toBe(0);
    expect(result.timeline[4].monthlyContribution).toBe(20_000_000);
    expect(result.monthsToGoal).toBe(8);
    expect(result.finalBalance).toBe(100_000_000);
  });

  it("cộng tháng an toàn không bị tràn ngày ở tháng 2 năm thường và năm nhuận", () => {
    const nonLeap = simulateGoal({
      targetAmount: 10_000_000,
      initialBalance: 10_000_000,
      annualInflationRate: 0,
      annualYieldRate: 0,
      startDate: "2026-01-31",
      members: [],
    });
    expect(nonLeap.projectedCompletionDate).toBe("2026-02-28");

    const leap = simulateGoal({
      targetAmount: 10_000_000,
      initialBalance: 10_000_000,
      annualInflationRate: 0,
      annualYieldRate: 0,
      startDate: "2028-01-31",
      members: [],
    });
    expect(leap.projectedCompletionDate).toBe("2028-02-29");
  });

  it("xử lý maxMonths = 0", () => {
    const result = simulateGoal({
      targetAmount: 100_000_000,
      initialBalance: 5_000_000,
      annualInflationRate: 5,
      annualYieldRate: 5,
      startDate: "2027-01-01",
      members: [],
      maxMonths: 0,
    });

    expect(result.achievable).toBe(false);
    expect(result.monthsToGoal).toBeNull();
    expect(result.timeline).toEqual([]);
    expect(result.finalBalance).toBe(5_000_000);
    expect(result.finalAdjustedTarget).toBe(100_000_000);
  });

  it("báo lỗi khi startDate sai định dạng hoặc không hợp lệ", () => {
    expect(() =>
      simulateGoal({
        targetAmount: 100_000_000,
        annualInflationRate: 5,
        annualYieldRate: 5,
        startDate: "01/01/2027",
        members: [],
      })
    ).toThrow();

    expect(() =>
      simulateGoal({
        targetAmount: 100_000_000,
        annualInflationRate: 5,
        annualYieldRate: 5,
        startDate: "2027-13-01",
        members: [],
      })
    ).toThrow();
  });
});

describe("calculateDailyBudget", () => {
  it("trả về SAFE khi hạn mức còn lại đạt từ 80% mức cơ bản trở lên", () => {
    // Tháng 4/2026 có 30 ngày; hôm nay ngày 16 => còn 15 ngày (tính cả hôm nay)
    const result = calculateDailyBudget({
      monthlyIncome: 15_000_000,
      fixedExpenses: 5_000_000,
      goalCommitments: 4_000_000,
      spentThisMonth: 3_000_000,
      today: new Date(2026, 3, 16),
    });

    expect(result.disposableMonthly).toBe(6_000_000);
    expect(result.remainingForMonth).toBe(3_000_000);
    expect(result.daysInMonth).toBe(30);
    expect(result.remainingDays).toBe(15);
    expect(result.baselineDailyLimit).toBe(200_000);
    expect(result.dailySafeLimit).toBe(200_000);
    expect(result.status).toBe("SAFE");
  });

  it("trả về SAFE ngay đúng biên 80% của baselineDailyLimit", () => {
    // disposable = 3.000.000 / 30 = 100.000 baseline; 80% = 80.000
    // Còn 10 ngày (ngày 21/04), đã tiêu 2.200.000 => còn 800.000 => 80.000/ngày
    const result = calculateDailyBudget({
      monthlyIncome: 10_000_000,
      fixedExpenses: 4_000_000,
      goalCommitments: 3_000_000,
      spentThisMonth: 2_200_000,
      today: new Date(2026, 3, 21),
    });

    expect(result.baselineDailyLimit).toBe(100_000);
    expect(result.dailySafeLimit).toBe(80_000);
    expect(result.status).toBe("SAFE");
  });

  it("trả về WARNING khi hạn mức dương nhưng dưới 80% mức cơ bản", () => {
    const result = calculateDailyBudget({
      monthlyIncome: 15_000_000,
      fixedExpenses: 5_000_000,
      goalCommitments: 4_000_000,
      spentThisMonth: 4_500_000,
      today: new Date(2026, 3, 16), // còn 15 ngày
    });

    expect(result.baselineDailyLimit).toBe(200_000);
    expect(result.dailySafeLimit).toBe(100_000); // 50% baseline
    expect(result.status).toBe("WARNING");
  });

  it("trả về OVER_BUDGET khi đã tiêu hết đúng bằng ngân sách (limit = 0)", () => {
    const result = calculateDailyBudget({
      monthlyIncome: 10_000_000,
      fixedExpenses: 5_000_000,
      goalCommitments: 2_000_000,
      spentThisMonth: 3_000_000,
      today: new Date(2026, 3, 20),
    });

    expect(result.remainingForMonth).toBe(0);
    expect(result.dailySafeLimit).toBe(0);
    expect(result.status).toBe("OVER_BUDGET");
  });

  it("trả về OVER_BUDGET khi đã tiêu vượt ngân sách (hạn mức âm)", () => {
    const result = calculateDailyBudget({
      monthlyIncome: 12_000_000,
      fixedExpenses: 5_000_000,
      goalCommitments: 4_000_000,
      spentThisMonth: 3_500_000,
      today: new Date(2026, 3, 21), // còn 10 ngày
    });

    expect(result.disposableMonthly).toBe(3_000_000);
    expect(result.remainingForMonth).toBe(-500_000);
    expect(result.dailySafeLimit).toBe(-50_000);
    expect(result.status).toBe("OVER_BUDGET");
  });

  it("trả về OVER_BUDGET khi cam kết vượt thu nhập (disposable âm, chưa tiêu gì)", () => {
    const result = calculateDailyBudget({
      monthlyIncome: 8_000_000,
      fixedExpenses: 5_000_000,
      goalCommitments: 4_000_000,
      spentThisMonth: 0,
      today: new Date(2026, 3, 1),
    });

    expect(result.disposableMonthly).toBe(-1_000_000);
    expect(result.remainingForMonth).toBe(-1_000_000);
    expect(result.dailySafeLimit).toBe(Math.floor(-1_000_000 / 30));
    expect(result.status).toBe("OVER_BUDGET");
  });

  it("xử lý ngày cuối cùng của tháng, tháng 2 năm thường và năm nhuận", () => {
    const lastDayNonLeap = calculateDailyBudget({
      monthlyIncome: 10_000_000,
      fixedExpenses: 4_000_000,
      goalCommitments: 3_200_000,
      spentThisMonth: 2_600_000,
      today: new Date(2026, 1, 28), // 28/02/2026
    });
    expect(lastDayNonLeap.daysInMonth).toBe(28);
    expect(lastDayNonLeap.remainingDays).toBe(1);
    expect(lastDayNonLeap.baselineDailyLimit).toBe(100_000);
    expect(lastDayNonLeap.dailySafeLimit).toBe(200_000);
    expect(lastDayNonLeap.status).toBe("SAFE");

    const leapFeb = calculateDailyBudget({
      monthlyIncome: 10_000_000,
      fixedExpenses: 4_000_000,
      goalCommitments: 3_100_000,
      spentThisMonth: 0,
      today: new Date(2028, 1, 1), // 01/02/2028
    });
    expect(leapFeb.daysInMonth).toBe(29);
    expect(leapFeb.remainingDays).toBe(29);
    expect(leapFeb.dailySafeLimit).toBe(100_000);
    expect(leapFeb.status).toBe("SAFE");
  });

  it("luôn làm tròn xuống với Math.floor cho cả số dương và âm", () => {
    const pos = calculateDailyBudget({
      monthlyIncome: 100_000,
      fixedExpenses: 0,
      goalCommitments: 0,
      spentThisMonth: 0,
      today: new Date(2026, 0, 1), // 31 ngày
    });
    expect(pos.dailySafeLimit).toBe(Math.floor(100_000 / 31));

    const neg = calculateDailyBudget({
      monthlyIncome: 100_000,
      fixedExpenses: 100_001,
      goalCommitments: 0,
      spentThisMonth: 0,
      today: new Date(2026, 0, 30), // 2 ngày
    });
    expect(neg.dailySafeLimit).toBe(-1); // Math.floor(-1/2) = -1
    expect(neg.status).toBe("OVER_BUDGET");
  });
});

describe("format utilities", () => {
  it("formatVND đúng chuẩn vi-VN", () => {
    expect(formatVND(1_000_000)).toBe("1.000.000 ₫");
    expect(formatVND(0)).toBe("0 ₫");
    expect(formatVND(-0.2)).toBe("0 ₫");
    expect(formatVND(-50_000)).toBe("-50.000 ₫");
    expect(formatVND(1_234.6)).toBe("1.235 ₫");
    expect(formatVND(Number.NaN)).toBe("0 ₫");
  });

  it("formatNumberVN và parseVNDInput", () => {
    expect(formatNumberVN(3_500_000)).toBe("3.500.000");
    expect(parseVNDInput("3.500.000 ₫")).toBe(3_500_000);
    expect(parseVNDInput("")).toBe(0);
    expect(parseVNDInput("abc")).toBe(0);
  });

  it("formatCompactVND rút gọn chính xác", () => {
    expect(formatCompactVND(1_100_000_000)).toBe("1,1 tỷ");
    expect(formatCompactVND(2_000_000_000)).toBe("2 tỷ");
    expect(formatCompactVND(3_500_000)).toBe("3,5 tr");
    expect(formatCompactVND(150_000_000)).toBe("150 tr");
    expect(formatCompactVND(500_000)).toBe("500k");
    expect(formatCompactVND(-1_200_000)).toBe("-1,2 tr");
    expect(formatCompactVND(500)).toBe("500 ₫");
  });

  it("format ngày và thời lượng tiếng Việt", () => {
    expect(formatDateVN("2027-01-05")).toBe("05/01/2027");
    expect(formatDateVN("invalid")).toBe("invalid");
    expect(formatMonthYearVN("2027-01-05")).toBe("Tháng 01/2027");
    expect(formatMonthYearVN("invalid")).toBe("invalid");
    expect(formatDurationMonths(0)).toBe("0 tháng");
    expect(formatDurationMonths(7)).toBe("7 tháng");
    expect(formatDurationMonths(24)).toBe("2 năm");
    expect(formatDurationMonths(75)).toBe("6 năm 3 tháng");
  });
});
