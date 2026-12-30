import { z } from "zod";
import { EXPENSE_CATEGORIES } from "@/types/database";
import { isAllowedCoverImage } from "@/lib/dreams";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthYearRegex = /^\d{4}-(0[1-9]|1[0-2])$/;
const uuidRegex =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const createGoalSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Vui lòng nhập tên quỹ (tối thiểu 2 ký tự).")
      .max(80, "Tên quỹ tối đa 80 ký tự."),
    description: z
      .string()
      .trim()
      .max(240, "Mô tả tối đa 240 ký tự.")
      .optional(),
    targetAmount: z
      .number()
      .int("Số tiền mục tiêu phải là số nguyên.")
      .min(100_000, "Mục tiêu tối thiểu là 100.000 ₫.")
      .max(500_000_000_000, "Số tiền mục tiêu quá lớn."),
    inflationRate: z.number().min(0).max(30).optional().default(0),
    expectedYieldRate: z.number().min(0).max(40).optional().default(0),
    startDate: z.string().regex(isoDateRegex).optional(),
    bankBin: z.string().trim().max(20).optional(),
    bankName: z.string().trim().max(80).optional(),
    bankAccountNo: z.string().trim().max(40).optional(),
    bankAccountName: z.string().trim().max(100).optional(),
    category: z.enum(["house", "apartment", "car", "dream"]).optional().default("house"),
    coverImage: z
      .string()
      .trim()
      .max(500)
      .refine((v) => isAllowedCoverImage(v), "Đường dẫn ảnh bìa không hợp lệ.")
      .optional(),
  })
  .superRefine((data, ctx) => {
    const anyBankField = Boolean(
      data.bankBin || data.bankAccountNo || data.bankAccountName
    );
    if (!anyBankField) {
      return;
    }
    if (!data.bankBin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng chọn ngân hàng.",
        path: ["bankBin"],
      });
    }
    if (!data.bankAccountNo || data.bankAccountNo.replace(/\s+/g, "").length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập số tài khoản hợp lệ.",
        path: ["bankAccountNo"],
      });
    }
    if (!data.bankAccountName || data.bankAccountName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập tên chủ tài khoản.",
        path: ["bankAccountName"],
      });
    }
  });

export const updateGoalSettingsSchema = z
  .object({
    goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
    name: z
      .string()
      .trim()
      .min(2, "Vui lòng nhập tên quỹ (tối thiểu 2 ký tự).")
      .max(80, "Tên quỹ tối đa 80 ký tự."),
    description: z.string().trim().max(240, "Mô tả tối đa 240 ký tự.").optional(),
    targetAmount: z
      .number()
      .int("Số tiền mục tiêu phải là số nguyên.")
      .min(100_000, "Mục tiêu tối thiểu là 100.000 ₫.")
      .max(500_000_000_000, "Số tiền mục tiêu quá lớn."),
    category: z.enum(["house", "apartment", "car", "dream"]),
    coverImage: z
      .string()
      .trim()
      .max(500)
      .refine((v) => isAllowedCoverImage(v), "Đường dẫn ảnh bìa không hợp lệ."),
    bankBin: z.string().trim().max(20).optional(),
    bankName: z.string().trim().max(80).optional(),
    bankAccountNo: z.string().trim().max(40).optional(),
    bankAccountName: z.string().trim().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    const anyBankField = Boolean(
      data.bankBin || data.bankAccountNo || data.bankAccountName
    );
    if (!anyBankField) {
      return;
    }
    if (!data.bankBin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng chọn ngân hàng.",
        path: ["bankBin"],
      });
    }
    if (!data.bankAccountNo || data.bankAccountNo.replace(/\s+/g, "").length < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập số tài khoản hợp lệ.",
        path: ["bankAccountNo"],
      });
    }
    if (!data.bankAccountName || data.bankAccountName.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Vui lòng nhập tên chủ tài khoản.",
        path: ["bankAccountName"],
      });
    }
  });

export const updateGoalStatusSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  status: z.enum(["ACTIVE", "ARCHIVED"]),
});

export const deleteGoalSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  confirmName: z.string().trim().min(1, "Vui lòng nhập đúng tên quỹ để xác nhận."),
});

export const updateGoalBankSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  bankBin: z.string().trim().min(4, "Vui lòng chọn ngân hàng.").max(20),
  bankName: z.string().trim().min(2, "Thiếu tên ngân hàng.").max(80),
  bankAccountNo: z
    .string()
    .trim()
    .min(4, "Vui lòng nhập số tài khoản hợp lệ.")
    .max(40, "Số tài khoản quá dài."),
  bankAccountName: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tên chủ tài khoản.")
    .max(100, "Tên chủ tài khoản quá dài."),
});

export const simpleMonthlyTargetSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  monthlyAmount: z
    .number()
    .int("Số tiền phải là số nguyên.")
    .min(0, "Số tiền không được âm.")
    .max(10_000_000_000, "Số tiền quá lớn."),
});

export const joinGoalSchema = z.object({
  code: z
    .string()
    .trim()
    .min(4, "Mã mời tối thiểu 4 ký tự.")
    .max(32, "Mã mời quá dài."),
});

export const createLedgerEntrySchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  amount: z
    .number()
    .int("Số tiền phải là số nguyên VND.")
    .min(1_000, "Số tiền tối thiểu là 1.000 ₫.")
    .max(100_000_000_000, "Số tiền vượt giới hạn hỗ trợ."),
  type: z.enum(["DEPOSIT", "INTEREST", "WITHDRAWAL"]),
  transactionDate: z
    .string()
    .regex(isoDateRegex, "Ngày giao dịch không đúng định dạng YYYY-MM-DD."),
  note: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự.").optional(),
  receiptPath: z.string().trim().max(300).nullable().optional(),
  idempotencyKey: z
    .string()
    .regex(uuidRegex, "Khóa chống gửi trùng không hợp lệ."),
});

export const createAdjustmentSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  referenceEntryId: z.string().regex(uuidRegex, "Mã giao dịch gốc không hợp lệ."),
  direction: z.enum(["ADD", "SUBTRACT"]),
  amount: z
    .number()
    .int("Số tiền điều chỉnh phải là số nguyên VND.")
    .min(1_000, "Số tiền điều chỉnh tối thiểu là 1.000 ₫.")
    .max(100_000_000_000, "Số tiền vượt giới hạn hỗ trợ."),
  transactionDate: z
    .string()
    .regex(isoDateRegex, "Ngày điều chỉnh không đúng định dạng YYYY-MM-DD."),
  note: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập lý do điều chỉnh (tối thiểu 3 ký tự).")
    .max(300, "Ghi chú tối đa 300 ký tự."),
  idempotencyKey: z
    .string()
    .regex(uuidRegex, "Khóa chống gửi trùng không hợp lệ."),
});

export const reviewLedgerEntrySchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  entryId: z.string().regex(uuidRegex, "Mã giao dịch không hợp lệ."),
  decision: z.enum(["VERIFIED", "REJECTED"]),
});

export const recordSpecialEntrySchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  entryType: z.enum(["INTEREST", "EXPENSE"]),
  amount: z
    .number()
    .int("Số tiền phải là số nguyên VND.")
    .min(1_000, "Số tiền tối thiểu là 1.000 ₫.")
    .max(100_000_000_000, "Số tiền vượt giới hạn hỗ trợ."),
  transactionDate: z
    .string()
    .regex(isoDateRegex, "Ngày giao dịch không đúng định dạng YYYY-MM-DD."),
  note: z.string().trim().max(300, "Ghi chú tối đa 300 ký tự.").optional(),
  receiptPath: z.string().trim().max(300).nullable().optional(),
  idempotencyKey: z
    .string()
    .regex(uuidRegex, "Khóa chống gửi trùng không hợp lệ."),
});

export const saveMilestoneSchema = z.object({
  id: z.string().regex(uuidRegex).optional(),
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  title: z
    .string()
    .trim()
    .min(2, "Vui lòng nhập tên cột mốc (tối thiểu 2 ký tự).")
    .max(80, "Tên cột mốc tối đa 80 ký tự."),
  targetAmount: z
    .number()
    .int("Số tiền cột mốc phải là số nguyên VND.")
    .min(100_000, "Cột mốc tối thiểu là 100.000 ₫.")
    .max(500_000_000_000, "Số tiền cột mốc quá lớn."),
  sortOrder: z.number().int().min(0).max(100).optional(),
});

export const deleteMilestoneSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  milestoneId: z.string().regex(uuidRegex, "Mã cột mốc không hợp lệ."),
});

export const updateReminderDaySchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  reminderDay: z
    .number()
    .int("Ngày nhắc phải là số nguyên.")
    .min(1, "Ngày nhắc từ ngày 1 đến 28.")
    .max(28, "Ngày nhắc từ ngày 1 đến 28."),
});

export const savePhaseSchema = z
  .object({
    id: z.string().regex(uuidRegex).optional(),
    goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
    label: z.string().trim().max(80, "Nhãn giai đoạn tối đa 80 ký tự.").optional(),
    startMonth: z
      .number()
      .int()
      .min(1, "Tháng bắt đầu tối thiểu là 1.")
      .max(360, "Tháng bắt đầu tối đa là 360."),
    endMonth: z
      .number()
      .int()
      .min(1, "Tháng kết thúc tối thiểu là 1.")
      .max(360, "Tháng kết thúc tối đa là 360.")
      .nullable(),
    monthlyAmount: z
      .number()
      .int("Mức góp phải là số nguyên VND.")
      .min(0, "Mức góp không được âm.")
      .max(10_000_000_000, "Mức góp vượt giới hạn hỗ trợ."),
  })
  .refine(
    (data) => data.endMonth === null || data.endMonth >= data.startMonth,
    {
      message: "Tháng kết thúc phải lớn hơn hoặc bằng tháng bắt đầu.",
      path: ["endMonth"],
    }
  );

export const updateMemberRoleSchema = z.object({
  goalId: z.string().regex(uuidRegex, "Mã quỹ không hợp lệ."),
  targetUserId: z.string().regex(uuidRegex, "Mã thành viên không hợp lệ."),
  role: z.enum(["TREASURER", "MEMBER", "VIEWER"]),
});

export const savePersonalBudgetSchema = z.object({
  monthYear: z
    .string()
    .regex(monthYearRegex, "Tháng không đúng định dạng YYYY-MM."),
  monthlyIncome: z
    .number()
    .int("Thu nhập phải là số nguyên VND.")
    .min(0, "Thu nhập không được âm.")
    .max(50_000_000_000, "Thu nhập vượt giới hạn hỗ trợ."),
  fixedExpenses: z
    .number()
    .int("Chi phí cố định phải là số nguyên VND.")
    .min(0, "Chi phí cố định không được âm.")
    .max(50_000_000_000, "Chi phí cố định vượt giới hạn hỗ trợ."),
});

export const createDailyExpenseSchema = z.object({
  amount: z
    .number()
    .int("Số tiền chi phải là số nguyên.")
    .min(1_000, "Số tiền tối thiểu là 1.000 ₫.")
    .max(1_000_000_000, "Số tiền quá lớn."),
  category: z
    .enum(EXPENSE_CATEGORIES as [string, ...string[]])
    .optional()
    .default("Khác"),
  note: z.string().trim().max(200, "Ghi chú tối đa 200 ký tự.").optional(),
  spentAt: z
    .string()
    .regex(isoDateRegex, "Ngày chi không đúng định dạng YYYY-MM-DD."),
});

export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_RECEIPT_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
};

export function isValidReceiptPath(
  path: string,
  goalId: string,
  expectedUserId?: string
): boolean {
  if (path.includes("..") || path.startsWith("/")) {
    return false;
  }
  const ownerPart = expectedUserId ? expectedUserId : "[0-9a-f-]{36}";
  const pattern = new RegExp(
    `^${goalId}/${ownerPart}/[0-9a-f-]{36}\\.(jpg|jpeg|png|webp|gif|heic)$`,
    "i"
  );
  return pattern.test(path);
}
