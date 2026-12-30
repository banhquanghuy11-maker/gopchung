const viNumberFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 0,
});

function normalizeIntegerVND(amount: number): number {
  if (!Number.isFinite(amount)) {
    return 0;
  }
  const rounded = Math.round(amount);
  return rounded === 0 ? 0 : rounded;
}

/**
 * Format số tiền nguyên VND theo chuẩn vi-VN: "1.000.000 ₫"
 */
export function formatVND(amount: number): string {
  const value = normalizeIntegerVND(amount);
  return `${viNumberFormatter.format(value)} ₫`;
}

/**
 * Format số nguyên với dấu chấm ngăn cách hàng nghìn: "1.000.000"
 */
export function formatNumberVN(amount: number): string {
  const value = normalizeIntegerVND(amount);
  return viNumberFormatter.format(value);
}

/**
 * Parse chuỗi người dùng nhập thành số nguyên VND không âm.
 */
export function parseVNDInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return 0;
  }
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

/**
 * Format rút gọn cho trục biểu đồ hoặc nhãn tóm tắt (VD: "1,1 tỷ", "3,5 tr", "500 nghìn").
 */
export function formatCompactVND(amount: number): string {
  const value = normalizeIntegerVND(amount);
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (abs >= 1_000_000_000) {
    const billions = abs / 1_000_000_000;
    const formatted = billions.toFixed(billions >= 10 ? 1 : 2).replace(/\.?0+$/, "").replace(".", ",");
    return `${sign}${formatted} tỷ`;
  }

  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const formatted = millions.toFixed(millions >= 100 ? 0 : 1).replace(/\.0$/, "").replace(".", ",");
    return `${sign}${formatted} tr`;
  }

  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }

  return `${sign}${abs} ₫`;
}

/**
 * Format ngày ISO YYYY-MM-DD sang DD/MM/YYYY mà không bị lệch múi giờ.
 */
export function formatDateVN(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) {
    return isoDate;
  }
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

/**
 * Format ngày ISO YYYY-MM-DD sang "Tháng MM/YYYY".
 */
export function formatMonthYearVN(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) {
    return isoDate;
  }
  const [year, month] = parts;
  return `Tháng ${month}/${year}`;
}

/**
 * Chuyển tổng số tháng sang chuỗi tiếng Việt dễ đọc: "6 năm 3 tháng".
 */
export function formatDurationMonths(totalMonths: number): string {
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
