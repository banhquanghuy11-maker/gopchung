function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function formatIcsDate(date: Date): string {
  return `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
}

function formatIcsTimestampUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

/**
 * Sinh file lịch nhắc đóng quỹ hằng tháng (.ics) chuẩn RFC 5545
 * lặp lại mỗi tháng vào ngày `reminderDay` (clamp 1..28).
 */
export function buildMonthlyReminderIcs(params: {
  goalId: string;
  goalName: string;
  goalUrl: string;
  reminderDay: number;
  now?: Date;
}): string {
  const now = params.now ?? new Date();
  const safeDay = Math.max(1, Math.min(28, Math.floor(params.reminderDay) || 5));

  // Chọn lần nhắc tiếp theo: nếu hôm nay <= safeDay thì tháng này, ngược lại tháng sau.
  const firstDate =
    now.getDate() <= safeDay
      ? new Date(now.getFullYear(), now.getMonth(), safeDay)
      : new Date(now.getFullYear(), now.getMonth() + 1, safeDay);

  const summary = `Góp quỹ gia đình: ${params.goalName}`;
  const description = `Nhắc đóng góp hằng tháng vào quỹ "${params.goalName}" trên CoNest.\nMở quỹ tại: ${params.goalUrl}`;
  const uid = `conest-goal-${params.goalId}@conest.app`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//CoNest//Family Goal Reminder//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatIcsTimestampUtc(now)}`,
    `DTSTART;VALUE=DATE:${formatIcsDate(firstDate)}`,
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${safeDay}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${params.goalUrl}`,
    "BEGIN:VALARM",
    "TRIGGER:PT9H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Tạo nhanh 4 cột mốc mẫu (25%, 50%, 75%, 100%) theo chủ đề ước mơ.
 */
export function buildDefaultMilestones(
  category: string | null | undefined,
  targetAmount: number
): Array<{ title: string; targetAmount: number; sortOrder: number }> {
  const safeTarget = Math.max(100_000, Math.round(targetAmount));

  const labelsByCategory: Record<string, [string, string, string, string]> = {
    house: ["Khởi động", "Đủ tiền móng", "Xong phần thô", "Về đích"],
    apartment: ["Khởi động", "Đủ tiền cọc", "Đủ vốn trả trước", "Về đích"],
    car: ["Khởi động", "Nửa chặng đường", "Sẵn sàng đặt cọc", "Về đích"],
    dream: ["Khởi động", "Nửa chặng đường", "Gần hoàn tất", "Về đích"],
  };

  const labels = labelsByCategory[category ?? "house"] ?? labelsByCategory.house;
  const percents = [0.25, 0.5, 0.75, 1];

  return percents.map((pct, index) => ({
    title: labels[index],
    targetAmount: Math.round(safeTarget * pct),
    sortOrder: index + 1,
  }));
}
