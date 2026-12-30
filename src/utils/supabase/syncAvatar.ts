import type { SupabaseClient, User } from "@supabase/supabase-js";

export function extractGoogleAvatarUrl(user: User): string | null {
  const candidate =
    (typeof user.user_metadata?.avatar_url === "string" &&
      user.user_metadata.avatar_url.trim()) ||
    (typeof user.user_metadata?.picture === "string" &&
      user.user_metadata.picture.trim()) ||
    "";

  if (!candidate) {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return candidate;
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Nếu profiles.avatar_url đang trống mà user có ảnh từ Google OAuth,
 * tự động lưu sang bảng profiles để cả nhà đều thấy ảnh đại diện.
 */
export async function syncGoogleAvatarIfMissing(
  supabase: SupabaseClient,
  user: User,
  existingAvatarUrl: string | null | undefined
): Promise<string | null> {
  const current = existingAvatarUrl?.trim() || null;
  if (current) {
    return current;
  }

  const googleAvatar = extractGoogleAvatarUrl(user);
  if (!googleAvatar) {
    return null;
  }

  try {
    await supabase
      .from("profiles")
      .upsert(
        { id: user.id, avatar_url: googleAvatar },
        { onConflict: "id" }
      );
  } catch {
    // Bỏ qua lỗi phụ để không chặn luồng tải trang
  }

  return googleAvatar;
}
