import type {
  ContributionPhaseRow,
  EntryType,
  LedgerEntryRow,
} from "@/types/database";
import type { GoalMember } from "./simulateGoal";

export function resolveEntryType(
  entry: Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
): EntryType {
  if (
    entry.entry_type === "CONTRIBUTION" ||
    entry.entry_type === "INTEREST" ||
    entry.entry_type === "EXPENSE"
  ) {
    return entry.entry_type;
  }
  if (entry.type === "INTEREST") {
    return "INTEREST";
  }
  if (entry.type === "WITHDRAWAL") {
    return "EXPENSE";
  }
  return "CONTRIBUTION";
}

export interface GoalFinancialSummary {
  totalContribution: number;
  totalInterest: number;
  totalExpense: number;
  currentBalance: number;
}

/**
 * Tính toán tài chính lõi của quỹ (chỉ tính các bản ghi VERIFIED):
 * currentBalance = Tổng CONTRIBUTION + Tổng INTEREST - Tổng EXPENSE
 * Dùng Math.abs cho INTEREST và EXPENSE để an toàn với cả dữ liệu cũ (WITHDRAWAL lưu âm).
 */
export function computeGoalFinancials(
  entries: Array<
    Pick<LedgerEntryRow, "amount" | "status"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >
): GoalFinancialSummary {
  let totalContribution = 0;
  let totalInterest = 0;
  let totalExpense = 0;

  for (const entry of entries) {
    if (entry.status !== "VERIFIED") {
      continue;
    }
    const rawAmount = Math.round(Number(entry.amount) || 0);
    const kind = resolveEntryType(entry);

    if (kind === "INTEREST") {
      totalInterest += Math.abs(rawAmount);
    } else if (kind === "EXPENSE") {
      totalExpense += Math.abs(rawAmount);
    } else {
      totalContribution += rawAmount;
    }
  }

  return {
    totalContribution,
    totalInterest,
    totalExpense,
    currentBalance: totalContribution + totalInterest - totalExpense,
  };
}

export interface MonthlyGrowthPoint {
  monthKey: string; // YYYY-MM
  label: string; // T12
  contribution: number;
  interest: number;
  total: number;
}

export interface MonthlyGrowthForecast {
  months: MonthlyGrowthPoint[];
  avgMonthlyPace: number;
  monthsToTarget: number | null;
  projectedMonthLabel: string | null;
}

/**
 * Dựng dữ liệu tăng trưởng thực (CONTRIBUTION + INTEREST) của 6 tháng gần nhất
 * và dự báo thông minh dựa trên trung bình tối đa 3 tháng gần nhất có đóng góp.
 */
export function computeMonthlyGrowthAndForecast(
  entries: Array<
    Pick<LedgerEntryRow, "amount" | "status" | "transaction_date"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >,
  targetAmount: number,
  currentBalance: number,
  now: Date
): MonthlyGrowthForecast {
  const byMonth = new Map<string, { contribution: number; interest: number }>();

  for (const entry of entries) {
    if (entry.status !== "VERIFIED") {
      continue;
    }
    const kind = resolveEntryType(entry);
    if (kind === "EXPENSE") {
      continue;
    }
    const monthKey = String(entry.transaction_date).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) {
      continue;
    }
    const rawAmount = Math.round(Number(entry.amount) || 0);
    const bucket = byMonth.get(monthKey) ?? { contribution: 0, interest: 0 };
    if (kind === "INTEREST") {
      bucket.interest += Math.abs(rawAmount);
    } else if (rawAmount > 0) {
      bucket.contribution += rawAmount;
    }
    byMonth.set(monthKey, bucket);
  }

  const months: MonthlyGrowthPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const monthKey = toMonthYear(d);
    const bucket = byMonth.get(monthKey) ?? { contribution: 0, interest: 0 };
    months.push({
      monthKey,
      label: `T${d.getMonth() + 1}`,
      contribution: bucket.contribution,
      interest: bucket.interest,
      total: bucket.contribution + bucket.interest,
    });
  }

  // Lấy tối đa 3 tháng gần nhất có khoản CONTRIBUTION > 0 để dự báo tốc độ góp
  const activeContributionMonths = Array.from(byMonth.entries())
    .filter(([, b]) => b.contribution > 0)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 3);

  const avgMonthlyPace =
    activeContributionMonths.length > 0
      ? Math.round(
          activeContributionMonths.reduce(
            (sum, [, b]) => sum + b.contribution,
            0
          ) / activeContributionMonths.length
        )
      : 0;

  const remaining = Math.max(0, Math.round(targetAmount) - Math.round(currentBalance));
  let monthsToTarget: number | null = null;
  let projectedMonthLabel: string | null = null;

  if (remaining === 0) {
    monthsToTarget = 0;
  } else if (avgMonthlyPace > 0) {
    monthsToTarget = Math.ceil(remaining / avgMonthlyPace);
    const targetDate = new Date(
      now.getFullYear(),
      now.getMonth() + monthsToTarget,
      1
    );
    projectedMonthLabel = `Tháng ${String(targetDate.getMonth() + 1).padStart(2, "0")}/${targetDate.getFullYear()}`;
  }

  return {
    months,
    avgMonthlyPace,
    monthsToTarget,
    projectedMonthLabel,
  };
}

/**
 * Chuyển chuỗi ngày YYYY-MM-DD sang số thứ tự tháng (0-indexed) để tính hiệu tháng chính xác.
 */
function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || month < 1 || month > 12) {
    return null;
  }
  return { year, month };
}

/**
 * Tính chỉ số tháng thứ mấy (bắt đầu từ 1) của `targetMonthYear` (YYYY-MM)
 * so với `startDate` (YYYY-MM-DD) của quỹ.
 * Nếu `targetMonthYear` trước tháng bắt đầu, trả về <= 0.
 */
export function monthIndexFromStartDate(
  startDate: string,
  targetMonthYear: string
): number {
  const start = parseYearMonth(startDate);
  const target = parseYearMonth(targetMonthYear);
  if (!start || !target) {
    return 0;
  }
  return (target.year - start.year) * 12 + (target.month - start.month) + 1;
}

/**
 * Tính tổng cam kết góp quỹ của một tháng cụ thể dựa trên danh sách contribution_phases.
 */
export function getActiveCommitmentForMonth(
  phases: Array<Pick<ContributionPhaseRow, "start_month" | "end_month" | "monthly_amount">>,
  startDate: string,
  targetMonthYear: string
): number {
  const monthIndex = monthIndexFromStartDate(startDate, targetMonthYear);
  if (monthIndex < 1) {
    return 0;
  }

  let total = 0;
  for (const phase of phases) {
    if (
      phase.start_month <= monthIndex &&
      (phase.end_month === null || monthIndex <= phase.end_month)
    ) {
      total += Math.round(Number(phase.monthly_amount) || 0);
    }
  }
  return total;
}

/**
 * Tính số dư thực tế của quỹ = CONTRIBUTION + INTEREST - EXPENSE (chỉ bản ghi VERIFIED).
 */
export function computeVerifiedBalance(
  entries: Array<
    Pick<LedgerEntryRow, "amount" | "status"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >
): number {
  return computeGoalFinancials(entries).currentBalance;
}

/**
 * Tính tổng tiền đã đóng góp (chỉ CONTRIBUTION đã VERIFIED) theo từng user_id.
 * Không cộng tiền lãi hay trừ chi quỹ vào thành tích cá nhân.
 */
export function computeVerifiedByMember(
  entries: Array<
    Pick<LedgerEntryRow, "user_id" | "amount" | "status"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.status !== "VERIFIED") {
      continue;
    }
    if (resolveEntryType(entry) !== "CONTRIBUTION") {
      continue;
    }
    const current = totals[entry.user_id] ?? 0;
    totals[entry.user_id] = current + Math.round(Number(entry.amount) || 0);
  }
  return totals;
}

/**
 * Dịch chuyển các giai đoạn đóng góp theo số tháng đã trôi qua (`elapsedMonths`)
 * để chạy simulateGoal tiếp từ hiện tại với số dư thực tế hiện có.
 */
export function shiftMemberPhases(
  members: Array<{
    name: string;
    phases: Array<Pick<ContributionPhaseRow, "start_month" | "end_month" | "monthly_amount">>;
  }>,
  elapsedMonths: number
): GoalMember[] {
  const offset = Math.max(0, Math.floor(elapsedMonths));

  return members.map((member) => ({
    name: member.name,
    phases: member.phases
      .map((phase) => {
        const shiftedEnd =
          phase.end_month === null ? null : phase.end_month - offset;
        if (shiftedEnd !== null && shiftedEnd < 1) {
          return null;
        }
        const shiftedStart = Math.max(1, phase.start_month - offset);
        return {
          startMonth: shiftedStart,
          endMonth: shiftedEnd,
          monthlyAmount: Math.round(Number(phase.monthly_amount) || 0),
        };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null),
  }));
}

/**
 * Tính phần trăm tiến độ (0..100+ cho hiển thị nhãn, bar clamp 0..100).
 */
export function computeProgressPercent(
  verifiedBalance: number,
  targetAmount: number
): number {
  if (targetAmount <= 0) {
    return 0;
  }
  return Math.max(0, Math.round((verifiedBalance / targetAmount) * 1000) / 10);
}

/**
 * Định dạng YYYY-MM từ đối tượng Date (theo giờ local).
 */
export function toMonthYear(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Định dạng YYYY-MM-DD từ đối tượng Date (theo giờ local).
 */
export function toISODateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Trả về biên ngày [start, endExclusive) để truy vấn cả cột DATE lẫn TIMESTAMPTZ.
 */
export function getMonthDateBounds(monthYear: string): {
  start: string;
  endExclusive: string;
} {
  const parsed = parseYearMonth(monthYear);
  if (!parsed) {
    throw new Error(`Tháng không hợp lệ (cần YYYY-MM): "${monthYear}"`);
  }
  const start = `${parsed.year}-${String(parsed.month).padStart(2, "0")}-01`;
  const nextYear = parsed.month === 12 ? parsed.year + 1 : parsed.year;
  const nextMonth = parsed.month === 12 ? 1 : parsed.month + 1;
  const endExclusive = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { start, endExclusive };
}

/**
 * Chọn ngày tham chiếu cho calculateDailyBudget theo tháng đang xem:
 * - Tháng hiện tại -> dùng đúng `now`
 * - Tháng tương lai -> dùng ngày 1 của tháng đó (tính trọn tháng)
 * - Tháng quá khứ -> dùng ngày cuối tháng đó (chốt sổ)
 */
export function getBudgetReferenceDate(monthYear: string, now: Date): Date {
  const parsed = parseYearMonth(monthYear);
  if (!parsed) {
    return now;
  }

  const currentMonthYear = toMonthYear(now);
  if (monthYear === currentMonthYear) {
    return now;
  }

  if (monthYear > currentMonthYear) {
    return new Date(parsed.year, parsed.month - 1, 1);
  }

  // Tháng quá khứ: ngày cuối cùng của tháng
  return new Date(parsed.year, parsed.month, 0);
}
