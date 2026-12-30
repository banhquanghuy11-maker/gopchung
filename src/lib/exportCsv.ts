import { formatDateVN } from "@/lib/format";
import { computeGoalFinancials, resolveEntryType } from "@/lib/finance/goalHelpers";
import {
  ENTRY_TYPE_LABELS,
  type LedgerEntryRow,
  type LedgerEntryStatus,
} from "@/types/database";

const CSV_STATUS_LABELS: Record<LedgerEntryStatus, string> = {
  PENDING: "Chờ xác nhận",
  VERIFIED: "Đã xác nhận",
  REJECTED: "Từ chối",
};

/**
 * Chuyển tên quỹ tiếng Việt sang slug an toàn cho tên file tải về.
 * VD: "Xây nhà cho ba mẹ" -> "xay-nha-cho-ba-me"
 */
export function slugifyVietnamese(input: string): string {
  const normalized = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "quy";
}

/**
 * Escape đúng chuẩn CSV (RFC 4180): bọc ngoặc kép và nhân đôi dấu `"`
 * khi nội dung có dấu phẩy, ngoặc kép hoặc ký tự xuống dòng.
 */
export function escapeCsvCell(
  value: string | number | null | undefined
): string {
  if (value === null || value === undefined) {
    return "";
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Tạo tên file: conest-{slug-ten-quy}-{YYYY-MM-DD}.csv
 */
export function buildExportFilename(goalName: string, isoDate: string): string {
  const slug = slugifyVietnamese(goalName);
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? isoDate
    : isoDate.slice(0, 10);
  return `conest-${slug}-${safeDate}.csv`;
}

/**
 * Tạo nội dung file CSV chuẩn UTF-8 BOM cho Microsoft Excel tiếng Việt.
 * Cuối bảng có thêm dòng Tổng cộng các khoản đã xác nhận.
 */
export function buildLedgerCsv(
  entries: Array<
    Pick<
      LedgerEntryRow,
      "transaction_date" | "user_id" | "amount" | "status" | "note"
    > &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >,
  memberNames: Record<string, string>
): string {
  const headers = [
    "Ngày đóng góp",
    "Thành viên",
    "Loại giao dịch",
    "Số tiền (VNĐ)",
    "Trạng thái",
    "Ghi chú",
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];
  const { currentBalance } = computeGoalFinancials(entries);

  for (const entry of entries) {
    const kind = resolveEntryType(entry);
    const rawAmount = Math.round(Number(entry.amount) || 0);
    const signedAmount = kind === "EXPENSE" ? -Math.abs(rawAmount) : rawAmount;

    const row = [
      formatDateVN(String(entry.transaction_date).slice(0, 10)),
      memberNames[entry.user_id] ?? "Thành viên",
      ENTRY_TYPE_LABELS[kind],
      signedAmount,
      CSV_STATUS_LABELS[entry.status] ?? entry.status,
      entry.note ?? "",
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }

  lines.push(
    ["Tổng cộng đã xác nhận", "", "", currentBalance, "Đã xác nhận", ""]
      .map(escapeCsvCell)
      .join(",")
  );

  // Prefix UTF-8 BOM (\uFEFF) để Microsoft Excel mở không bị lỗi font tiếng Việt.
  return `\uFEFF${lines.join("\r\n")}`;
}
