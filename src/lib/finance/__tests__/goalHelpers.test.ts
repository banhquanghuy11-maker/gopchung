import { describe, expect, it } from "vitest";
import {
  computeProgressPercent,
  computeVerifiedBalance,
  computeVerifiedByMember,
  getActiveCommitmentForMonth,
  getBudgetReferenceDate,
  getMonthDateBounds,
  monthIndexFromStartDate,
  shiftMemberPhases,
  toISODateLocal,
  toMonthYear,
} from "../goalHelpers";
import {
  createLedgerEntrySchema,
  isValidReceiptPath,
  savePhaseSchema,
} from "../../phase2/schemas";

describe("goalHelpers", () => {
  it("monthIndexFromStartDate tính đúng chỉ số tháng thứ mấy (bắt đầu từ 1)", () => {
    expect(monthIndexFromStartDate("2026-10-01", "2026-10")).toBe(1);
    expect(monthIndexFromStartDate("2026-10-15", "2026-12")).toBe(3);
    expect(monthIndexFromStartDate("2026-01-01", "2027-01")).toBe(13);
    expect(monthIndexFromStartDate("2027-01-01", "2026-12")).toBe(0);
    expect(monthIndexFromStartDate("invalid", "2026-12")).toBe(0);
  });

  it("getActiveCommitmentForMonth lấy đúng mức cam kết của từng giai đoạn", () => {
    const phases = [
      { start_month: 1, end_month: 24, monthly_amount: 1_000_000 },
      { start_month: 25, end_month: null, monthly_amount: 4_500_000 },
    ];

    expect(getActiveCommitmentForMonth(phases, "2025-01-01", "2024-12")).toBe(0);
    expect(getActiveCommitmentForMonth(phases, "2025-01-01", "2025-01")).toBe(1_000_000);
    expect(getActiveCommitmentForMonth(phases, "2025-01-01", "2026-12")).toBe(1_000_000);
    expect(getActiveCommitmentForMonth(phases, "2025-01-01", "2027-01")).toBe(4_500_000);
  });

  it("computeVerifiedBalance và computeVerifiedByMember chỉ cộng giao dịch VERIFIED", () => {
    const entries = [
      { user_id: "u1", amount: 3_500_000, status: "VERIFIED" as const },
      { user_id: "u1", amount: 1_000_000, status: "PENDING" as const },
      { user_id: "u2", amount: 3_500_000, status: "VERIFIED" as const },
      { user_id: "u2", amount: 500_000, status: "REJECTED" as const },
      { user_id: "u1", amount: -500_000, status: "VERIFIED" as const }, // WITHDRAWAL / ADJUSTMENT
    ];

    expect(computeVerifiedBalance(entries)).toBe(6_500_000);
    expect(computeVerifiedByMember(entries)).toEqual({
      u1: 3_000_000,
      u2: 3_500_000,
    });
  });

  it("shiftMemberPhases dịch đúng lịch đóng góp khi quỹ đã chạy được một số tháng", () => {
    const shifted = shiftMemberPhases(
      [
        {
          name: "Em út",
          phases: [
            { start_month: 1, end_month: 12, monthly_amount: 1_000_000 },
            { start_month: 13, end_month: 24, monthly_amount: 2_000_000 },
            { start_month: 25, end_month: null, monthly_amount: 4_500_000 },
          ],
        },
      ],
      15
    );

    expect(shifted[0].phases).toEqual([
      { startMonth: 1, endMonth: 9, monthlyAmount: 2_000_000 },
      { startMonth: 10, endMonth: null, monthlyAmount: 4_500_000 },
    ]);
  });

  it("computeProgressPercent xử lý đúng số liệu bình thường và mục tiêu <= 0", () => {
    expect(computeProgressPercent(550_000_000, 1_100_000_000)).toBe(50);
    expect(computeProgressPercent(111_000_000, 1_000_000_000)).toBe(11.1);
    expect(computeProgressPercent(-50_000, 1_000_000)).toBe(0);
    expect(computeProgressPercent(100_000, 0)).toBe(0);
  });

  it("getMonthDateBounds xử lý đúng tháng thường và tháng 12 sang năm mới", () => {
    expect(getMonthDateBounds("2026-04")).toEqual({
      start: "2026-04-01",
      endExclusive: "2026-05-01",
    });
    expect(getMonthDateBounds("2026-12")).toEqual({
      start: "2026-12-01",
      endExclusive: "2027-01-01",
    });
    expect(() => getMonthDateBounds("2026-13")).toThrow();
  });

  it("getBudgetReferenceDate chọn đúng ngày tham chiếu cho quá khứ, hiện tại, tương lai", () => {
    const now = new Date(2026, 11, 30); // 30/12/2026
    expect(toISODateLocal(getBudgetReferenceDate("2026-12", now))).toBe("2026-12-30");
    expect(toISODateLocal(getBudgetReferenceDate("2027-01", now))).toBe("2027-01-01");
    expect(toISODateLocal(getBudgetReferenceDate("2026-02", now))).toBe("2026-02-28");
    expect(toMonthYear(now)).toBe("2026-12");
  });
});

describe("phase2 schemas & receipt path validation", () => {
  const goalId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const fileUuid = "33333333-3333-4333-8333-333333333333";

  it("isValidReceiptPath kiểm tra chặt chẽ cấu trúc {goal_id}/{user_id}/{uuid}.{ext}", () => {
    expect(
      isValidReceiptPath(`${goalId}/${userId}/${fileUuid}.jpg`, goalId, userId)
    ).toBe(true);
    expect(
      isValidReceiptPath(`${goalId}/${userId}/${fileUuid}.png`, goalId)
    ).toBe(true);
    expect(
      isValidReceiptPath(`other-goal/${userId}/${fileUuid}.jpg`, goalId, userId)
    ).toBe(false);
    expect(
      isValidReceiptPath(`${goalId}/../${userId}/${fileUuid}.jpg`, goalId, userId)
    ).toBe(false);
    expect(
      isValidReceiptPath(`${goalId}/${userId}/${fileUuid}.svg`, goalId, userId)
    ).toBe(false);
  });

  it("createLedgerEntrySchema và savePhaseSchema từ chối dữ liệu sai biên", () => {
    expect(
      createLedgerEntrySchema.safeParse({
        goalId,
        amount: 500, // < 1.000
        type: "DEPOSIT",
        transactionDate: "2026-12-30",
        idempotencyKey: fileUuid,
      }).success
    ).toBe(false);

    expect(
      savePhaseSchema.safeParse({
        goalId,
        startMonth: 12,
        endMonth: 6, // end < start
        monthlyAmount: 3_000_000,
      }).success
    ).toBe(false);
  });
});
