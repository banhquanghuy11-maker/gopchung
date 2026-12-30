/**
 * Tính số tháng còn lại theo phép chia đơn giản:
 * Math.ceil((mục tiêu - đã gom được) / tổng góp dự kiến mỗi tháng)
 * Trả về:
 * - 0 nếu đã đạt hoặc vượt mục tiêu
 * - null nếu chưa có mức góp dự kiến (> 0)
 */
export function estimateMonthsRemaining(
  targetAmount: number,
  collectedAmount: number,
  totalMonthlyCommitment: number
): number | null {
  const remaining = Math.max(0, Math.round(targetAmount) - Math.round(collectedAmount));
  if (remaining === 0) {
    return 0;
  }

  const monthly = Math.round(totalMonthlyCommitment);
  if (monthly <= 0) {
    return null;
  }

  return Math.ceil(remaining / monthly);
}

/**
 * Chuyển số tháng sang câu tiếng Việt tự nhiên cho gia đình dễ đọc.
 * VD: 63 -> "5 năm 3 tháng", 12 -> "1 năm", 5 -> "5 tháng".
 */
export function formatSimpleDuration(totalMonths: number): string {
  if (totalMonths <= 0) {
    return "0 tháng";
  }
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  if (years === 0) {
    return `${months} tháng`;
  }
  if (months === 0) {
    return `${years} năm`;
  }
  return `${years} năm ${months} tháng`;
}

/**
 * Tính nhanh cho trang chủ 10 giây:
 * - số tháng đạt mục tiêu
 * - số tiền mỗi người cần để dành/tháng
 * - số tiền mỗi người cần để dành/ngày (chia 30 ngày)
 */
export function calculateQuickGoal(
  targetAmount: number,
  peopleCount: number,
  totalMonthlyAmount: number
): {
  monthsNeeded: number | null;
  perPersonMonthly: number;
  perPersonDaily: number;
} {
  const safePeople = Math.max(1, Math.floor(peopleCount));
  const safeMonthly = Math.max(0, Math.round(totalMonthlyAmount));
  const monthsNeeded = estimateMonthsRemaining(targetAmount, 0, safeMonthly);
  const perPersonMonthly = Math.round(safeMonthly / safePeople);
  const perPersonDaily = Math.round(safeMonthly / safePeople / 30);

  return {
    monthsNeeded,
    perPersonMonthly,
    perPersonDaily,
  };
}
