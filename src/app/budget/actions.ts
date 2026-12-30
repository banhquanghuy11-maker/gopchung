"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import {
  createDailyExpenseSchema,
  savePersonalBudgetSchema,
} from "@/lib/phase2/schemas";
import {
  extractFieldErrors,
  mapDatabaseError,
  type ActionResult,
} from "@/lib/phase2/errors";

async function requireAuthenticatedUser() {
  if (!isSupabaseConfigured()) {
    return {
      error: "Chưa cấu hình kết nối Supabase (.env.local).",
      supabase: null,
      user: null,
    };
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      supabase: null,
      user: null,
    };
  }

  return { error: null, supabase, user };
}

export async function savePersonalBudgetAction(payload: {
  monthYear: string;
  monthlyIncome: number;
  fixedExpenses: number;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = savePersonalBudgetSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thu nhập và chi phí cố định.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { error } = await auth.supabase.from("personal_budgets").upsert(
    {
      user_id: auth.user.id,
      month_year: parsed.data.monthYear,
      monthly_income: parsed.data.monthlyIncome,
      fixed_expenses: parsed.data.fixedExpenses,
    },
    { onConflict: "user_id,month_year" }
  );

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể lưu ngân sách tháng."),
    };
  }

  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã lưu cấu hình thu nhập & chi phí cố định riêng tư.",
  };
}

export async function createDailyExpenseAction(payload: {
  amount: number;
  category?: string;
  note?: string;
  spentAt: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const parsed = createDailyExpenseSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin khoản chi.",
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const { error } = await auth.supabase.from("daily_expenses").insert({
    user_id: auth.user.id,
    amount: parsed.data.amount,
    category: parsed.data.category,
    note: parsed.data.note?.trim() || null,
    spent_at: parsed.data.spentAt,
  });

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể ghi nhận khoản chi."),
    };
  }

  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã ghi nhận khoản chi cá nhân.",
  };
}

export async function deleteDailyExpenseAction(payload: {
  expenseId: string;
}): Promise<ActionResult> {
  const auth = await requireAuthenticatedUser();
  if (auth.error || !auth.supabase || !auth.user) {
    return { status: "error", message: auth.error ?? "Chưa đăng nhập." };
  }

  const { error } = await auth.supabase
    .from("daily_expenses")
    .delete()
    .eq("id", payload.expenseId)
    .eq("user_id", auth.user.id);

  if (error) {
    return {
      status: "error",
      message: mapDatabaseError(error, "Không thể xóa khoản chi."),
    };
  }

  revalidatePath("/budget");

  return {
    status: "success",
    message: "Đã xóa khoản chi.",
  };
}
