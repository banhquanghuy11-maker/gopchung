import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./env";

export function createClient() {
  const config = getSupabaseConfig();
  if (!config) {
    throw new Error(
      "Thiếu cấu hình Supabase (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY). Vui lòng sao chép .env.local.example thành .env.local và điền thông tin dự án Supabase của bạn."
    );
  }

  return createBrowserClient(config.url, config.anonKey);
}
