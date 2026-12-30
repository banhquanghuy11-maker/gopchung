export type DailyBudgetStatus = "SAFE" | "WARNING" | "OVER_BUDGET";

export interface DailyBudgetInput {
  monthlyIncome: number;
  fixedExpenses: number;
  goalCommitments: number;
  spentThisMonth: number;
  today: Date;
}

export interface DailyBudgetResult {
  disposableMonthly: number;
  remainingForMonth: number;
  daysInMonth: number;
  remainingDays: number;
  dailySafeLimit: number;
  baselineDailyLimit: number;
  status: DailyBudgetStatus;
}

/**
 * Quy đổi ngược thu nhập, chi cố định và cam kết góp quỹ thành hạn mức chi tiêu hằng ngày.
 * Pure function — không phụ thuộc React hay database.
 */
export function calculateDailyBudget(input: DailyBudgetInput): DailyBudgetResult {
  const {
    monthlyIncome,
    fixedExpenses,
    goalCommitments,
    spentThisMonth,
    today,
  } = input;

  const disposableMonthly = monthlyIncome - fixedExpenses - goalCommitments;
  const remainingForMonth = disposableMonthly - spentThisMonth;

  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();
  const remainingDays = daysInMonth - today.getDate() + 1;

  const dailySafeLimit = Math.floor(remainingForMonth / remainingDays);
  const baselineDailyLimit = Math.floor(disposableMonthly / daysInMonth);

  let status: DailyBudgetStatus;
  if (dailySafeLimit <= 0) {
    status = "OVER_BUDGET";
  } else if (dailySafeLimit >= baselineDailyLimit * 0.8) {
    status = "SAFE";
  } else {
    status = "WARNING";
  }

  return {
    disposableMonthly,
    remainingForMonth,
    daysInMonth,
    remainingDays,
    dailySafeLimit,
    baselineDailyLimit,
    status,
  };
}
