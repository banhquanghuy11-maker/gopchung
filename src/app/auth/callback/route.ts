import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { syncGoogleAvatarIfMissing } from "@/utils/supabase/syncAvatar";

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = getSafeNextPath(searchParams.get("next"));

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", data.user.id)
          .maybeSingle();
        await syncGoogleAvatarIfMissing(supabase, data.user, profile?.avatar_url);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  const loginErrorUrl = new URL("/login", origin);
  loginErrorUrl.searchParams.set("next", next);
  loginErrorUrl.searchParams.set("error", "callback_failed");
  return NextResponse.redirect(loginErrorUrl);
}
