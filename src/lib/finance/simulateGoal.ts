export interface ContributionPhase {
  startMonth: number;
  endMonth: number | null;
  monthlyAmount: number;
}

export interface GoalMember {
  name: string;
  phases: ContributionPhase[];
}

export interface SimulateGoalInput {
  targetAmount: number;
  initialBalance?: number;
  annualInflationRate: number;
  annualYieldRate: number;
  startDate: string; // YYYY-MM-DD
  members: GoalMember[];
  maxMonths?: number; // mặc định 360 (30 năm)
}

export interface GoalTimelinePoint {
  month: number;
  date: string; // YYYY-MM-DD
  dateLabel: string; // MM/YYYY
  totalPrincipal: number;
  totalInterest: number;
  balance: number;
  adjustedTarget: number;
  monthlyContribution: number;
  monthlyInterest: number;
}

export interface SimulateGoalResult {
  achievable: boolean;
  monthsToGoal: number | null;
  projectedCompletionDate: string | null;
  finalBalance: number;
  finalAdjustedTarget: number;
  totalPrincipal: number;
  totalInterest: number;
  timeline: GoalTimelinePoint[];
}

function padTwo(value: number): string {
  return String(value).padStart(2, "0");
}

function parseStartDate(startDate: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) {
    throw new Error(`Ngày bắt đầu không hợp lệ (cần định dạng YYYY-MM-DD): "${startDate}"`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Ngày bắt đầu không hợp lệ: "${startDate}"`);
  }

  return { year, month, day };
}

function addMonthsUTC(
  start: { year: number; month: number; day: number },
  monthsToAdd: number
): { date: string; dateLabel: string } {
  const totalMonths = start.year * 12 + (start.month - 1) + monthsToAdd;
  const year = Math.floor(totalMonths / 12);
  const month = (totalMonths % 12) + 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(start.day, daysInMonth);

  return {
    date: `${year}-${padTwo(month)}-${padTwo(day)}`,
    dateLabel: `${padTwo(month)}/${year}`,
  };
}

function getMonthlyContribution(members: GoalMember[], month: number): number {
  let total = 0;

  for (const member of members) {
    for (const phase of member.phases) {
      if (phase.startMonth <= month && (phase.endMonth === null || month <= phase.endMonth)) {
        total += Math.round(phase.monthlyAmount);
      }
    }
  }

  return total;
}

/**
 * Giả lập lộ trình tích lũy mục tiêu theo từng tháng có tính lạm phát và lãi kép.
 * Pure function — không phụ thuộc React hay database.
 */
export function simulateGoal(input: SimulateGoalInput): SimulateGoalResult {
  const {
    targetAmount,
    initialBalance = 0,
    annualInflationRate,
    annualYieldRate,
    startDate,
    members,
    maxMonths = 360,
  } = input;

  const parsedStart = parseStartDate(startDate);
  const roundedInitial = Math.round(initialBalance);
  const roundedTarget = Math.round(targetAmount);

  const monthlyYieldRate = annualYieldRate / 100 / 12;
  const monthlyInflationRate = annualInflationRate / 100 / 12;

  let balance = roundedInitial;
  let totalPrincipal = roundedInitial;
  let totalInterest = 0;
  let finalAdjustedTarget = roundedTarget;
  let achievable = false;
  let monthsToGoal: number | null = null;
  let projectedCompletionDate: string | null = null;

  const timeline: GoalTimelinePoint[] = [];

  for (let m = 1; m <= maxMonths; m++) {
    const monthlyContribution = getMonthlyContribution(members, m);
    const monthlyInterest = Math.round(balance * monthlyYieldRate);

    balance = balance + monthlyInterest + monthlyContribution;
    totalPrincipal = totalPrincipal + monthlyContribution;
    totalInterest = totalInterest + monthlyInterest;

    const adjustedTarget = Math.round(
      roundedTarget * Math.pow(1 + monthlyInflationRate, m)
    );
    finalAdjustedTarget = adjustedTarget;

    const { date, dateLabel } = addMonthsUTC(parsedStart, m);

    timeline.push({
      month: m,
      date,
      dateLabel,
      totalPrincipal,
      totalInterest,
      balance,
      adjustedTarget,
      monthlyContribution,
      monthlyInterest,
    });

    if (balance >= adjustedTarget) {
      achievable = true;
      monthsToGoal = m;
      projectedCompletionDate = date;
      break;
    }
  }

  return {
    achievable,
    monthsToGoal,
    projectedCompletionDate,
    finalBalance: balance,
    finalAdjustedTarget,
    totalPrincipal,
    totalInterest,
    timeline,
  };
}
