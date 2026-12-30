import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ProfileWorkspace } from "@/components/profile/profile-workspace";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Tài khoản cá nhân",
};

function ProfileSkeleton() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="h-16 border-b border-border bg-background/80" />
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-6 space-y-5 animate-pulse">
        <div className="h-56 rounded-2xl bg-muted/60" />
        <div className="h-60 rounded-2xl bg-muted/60" />
      </main>
    </div>
  );
}

async function ProfileContent() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const fullName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    (typeof user.user_metadata?.full_name === "string" &&
      user.user_metadata.full_name.trim()) ||
    "";

  const displayName = fullName || user.email || "Bạn";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav displayName={displayName} />

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-6 pb-24 md:pb-10 space-y-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Tài khoản của tôi
          </h1>
          <p className="text-sm text-muted-foreground">
            Cập nhật tên hiển thị với người nhà và quản lý mật khẩu đăng nhập.
          </p>
        </div>

        <ProfileWorkspace
          initialFullName={fullName}
          email={user.email ?? ""}
        />
      </main>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
