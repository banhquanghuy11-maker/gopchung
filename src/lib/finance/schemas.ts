import { z } from "zod";

export const contributionPhaseSchema = z
  .object({
    startMonth: z.number().int().min(1, "Tháng bắt đầu phải >= 1").max(360),
    endMonth: z.number().int().min(1).max(360).nullable(),
    monthlyAmount: z.number().int().min(0, "Số tiền góp phải >= 0"),
  })
  .refine((phase) => phase.endMonth === null || phase.endMonth >= phase.startMonth, {
    message: "Tháng kết thúc phải >= tháng bắt đầu.",
    path: ["endMonth"],
  });

export const goalMemberSchema = z.object({
  name: z.string().trim().min(1, "Vui lòng nhập tên thành viên.").max(40),
  phases: z.array(contributionPhaseSchema),
});

export const simulateGoalFormSchema = z.object({
  targetAmount: z
    .number()
    .int()
    .min(1_000_000, "Mục tiêu tối thiểu là 1.000.000 ₫.")
    .max(500_000_000_000, "Mục tiêu vượt giới hạn hỗ trợ."),
  initialBalance: z.number().int().min(0, "Số dư hiện có không được âm."),
  annualInflationRate: z
    .number()
    .min(0, "Lạm phát không được âm.")
    .max(30, "Lạm phát tối đa 30%/năm."),
  annualYieldRate: z
    .number()
    .min(0, "Lãi suất không được âm.")
    .max(40, "Lãi suất tối đa 40%/năm."),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày bắt đầu cần đúng định dạng YYYY-MM-DD."),
  members: z.array(goalMemberSchema),
});
