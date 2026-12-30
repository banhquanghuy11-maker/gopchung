export interface ActionResult<T = undefined> {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
}

export function extractFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}

export function mapDatabaseError(
  error: { code?: string; message?: string } | null | undefined,
  fallback = "Không thể thực hiện thao tác. Vui lòng thử lại."
): string {
  if (!error) {
    return fallback;
  }

  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();

  if (code === "23505" || msg.includes("duplicate key")) {
    if (msg.includes("idempotency")) {
      return "Giao dịch này đã được ghi nhận trước đó (chống gửi trùng).";
    }
    return "Dữ liệu này đã tồn tại trên hệ thống.";
  }

  if (code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    return "Bạn không có quyền thực hiện thao tác này.";
  }

  if (msg.includes("invalid invite") || msg.includes("not found") || msg.includes("mã mời")) {
    return "Mã mời không tồn tại hoặc không còn hiệu lực.";
  }

  if (code === "22P02") {
    return "Định dạng dữ liệu gửi lên không hợp lệ.";
  }

  return error.message ? `${fallback} (${error.message})` : fallback;
}
