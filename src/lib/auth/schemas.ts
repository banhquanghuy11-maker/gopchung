import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email.")
    .email("Địa chỉ email không hợp lệ."),
  password: z
    .string()
    .min(1, "Vui lòng nhập mật khẩu.")
    .min(6, "Mật khẩu tối thiểu 6 ký tự."),
});

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Tên hiển thị tối thiểu 2 ký tự.")
      .max(60, "Tên hiển thị tối đa 60 ký tự."),
    email: z
      .string()
      .trim()
      .min(1, "Vui lòng nhập email.")
      .email("Địa chỉ email không hợp lệ."),
    password: z
      .string()
      .min(6, "Mật khẩu tối thiểu 6 ký tự.")
      .max(72, "Mật khẩu tối đa 72 ký tự."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận chưa khớp.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email.")
    .email("Địa chỉ email không hợp lệ."),
});

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, "Mật khẩu mới tối thiểu 6 ký tự.")
      .max(72, "Mật khẩu tối đa 72 ký tự."),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận chưa khớp.",
    path: ["confirmPassword"],
  });

export const updateProfileNameSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Tên hiển thị tối thiểu 2 ký tự.")
    .max(60, "Tên hiển thị tối đa 60 ký tự."),
  nickname: z
    .string()
    .trim()
    .max(30, "Danh xưng trong nhà tối đa 30 ký tự.")
    .optional(),
  bio: z
    .string()
    .trim()
    .max(120, "Câu động lực tối đa 120 ký tự.")
    .optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
