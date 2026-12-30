"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  loginSchema,
  registerSchema,
  updateProfileNameSchema,
} from "@/lib/auth/schemas";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/utils/supabase/env";

export interface AuthActionState {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
}

function mapSupabaseAuthError(errorMessage: string): string {
  const normalized = errorMessage.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Email hoặc mật khẩu chưa chính xác. Vui lòng thử lại.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Email chưa được xác nhận. Vui lòng kiểm tra hộp thư để kích hoạt tài khoản.";
  }
  if (normalized.includes("user already registered")) {
    return "Email này đã được đăng ký. Hãy chuyển sang trang Đăng nhập.";
  }
  if (normalized.includes("password should be at least")) {
    return "Mật khẩu phải có ít nhất 6 ký tự.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many requests")) {
    return "Bạn thao tác quá nhanh. Vui lòng đợi một lát rồi thử lại.";
  }
  if (normalized.includes("unable to validate email")) {
    return "Địa chỉ email không hợp lệ.";
  }

  return "Đã có lỗi xác thực xảy ra. Vui lòng kiểm tra thông tin và thử lại.";
}

function getSafeRedirectPath(rawPath: string | null): string {
  if (!rawPath || !rawPath.startsWith("/") || rawPath.startsWith("//")) {
    return "/dashboard";
  }
  return rawPath;
}

export async function signInAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message:
        "Chưa cấu hình kết nối Supabase. Hãy sao chép .env.local.example thành .env.local và điền NEXT_PUBLIC_SUPABASE_URL cùng NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin đăng nhập.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      status: "error",
      message: mapSupabaseAuthError(error.message),
    };
  }

  const nextPath = getSafeRedirectPath(
    typeof formData.get("next") === "string" ? String(formData.get("next")) : null
  );
  redirect(nextPath);
}

export async function signUpAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message:
        "Chưa cấu hình kết nối Supabase. Hãy sao chép .env.local.example thành .env.local và điền NEXT_PUBLIC_SUPABASE_URL cùng NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const parsed = registerSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin đăng ký.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) {
    return {
      status: "error",
      message: mapSupabaseAuthError(error.message),
    };
  }

  const nextPath = getSafeRedirectPath(
    typeof formData.get("next") === "string" ? String(formData.get("next")) : null
  );

  // Nếu Supabase tắt xác nhận email, session được tạo ngay -> quay về đúng trang đích (VD: /join/[code]).
  if (data.session) {
    redirect(nextPath);
  }

  return {
    status: "success",
    message:
      "Đăng ký thành công! Vui lòng kiểm tra hộp thư email (kể cả mục Thư rác) để xác nhận tài khoản trước khi đăng nhập.",
  };
}

export async function updateProfileNameAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Chưa cấu hình kết nối Supabase.",
    };
  }

  const parsed = updateProfileNameSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    nickname: String(formData.get("nickname") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Thông tin hồ sơ chưa hợp lệ.",
      fieldErrors,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  const { error: profileError } = await supabase.from("profiles").upsert(
    {
      id: user.id,
      full_name: parsed.data.fullName,
      nickname: parsed.data.nickname?.trim() || null,
      bio: parsed.data.bio?.trim() || null,
    },
    { onConflict: "id" }
  );

  if (profileError) {
    return {
      status: "error",
      message: `Chưa lưu được hồ sơ (${profileError.message}).`,
    };
  }

  const { error: authError } = await supabase.auth.updateUser({
    data: { full_name: parsed.data.fullName },
  });

  if (authError) {
    return {
      status: "error",
      message: `Đã lưu hồ sơ nhưng chưa đồng bộ tài khoản (${authError.message}).`,
    };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã cập nhật hồ sơ cá nhân!",
  };
}

export async function updateProfileAvatarAction(
  avatarUrl: string | null
): Promise<AuthActionState> {
  if (!isSupabaseConfigured()) {
    return { status: "error", message: "Chưa cấu hình kết nối Supabase." };
  }

  const cleanUrl = avatarUrl?.trim() || null;
  if (cleanUrl) {
    try {
      const parsed = new URL(cleanUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { status: "error", message: "Đường dẫn ảnh đại diện không hợp lệ." };
      }
    } catch {
      return { status: "error", message: "Đường dẫn ảnh đại diện không hợp lệ." };
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, avatar_url: cleanUrl }, { onConflict: "id" });

  if (error) {
    return {
      status: "error",
      message: `Chưa cập nhật được ảnh đại diện (${error.message}).`,
    };
  }

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/budget");

  return {
    status: "success",
    message: cleanUrl
      ? "Đã cập nhật ảnh đại diện!"
      : "Đã xóa ảnh đại diện, quay về chữ viết tắt mặc định.",
  };
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
