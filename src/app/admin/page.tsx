import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { getCurrentAdminUser } from "@/lib/adminAuth";
import { createClient } from "@/utils/supabase/server";

export const metadata: Metadata = {
  title: "Trung tâm Quản trị",
};

async function AdminPageContent() {
  const admin = await getCurrentAdminUser();
  if (!admin) {
    notFound();
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", admin.user.id)
    .maybeSingle();

  const displayName =
    (typeof profile?.full_name === "string" && profile.full_name.trim()) ||
    admin.user.email ||
    "Admin";

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950">
      <AppNav
        userId={admin.user.id}
        displayName={displayName}
        avatarUrl={profile?.avatar_url ?? null}
      />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
        <AdminDashboard currentAdminId={admin.user.id} />
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-slate-50 dark:bg-slate-950" />
      }
    >
      <AdminPageContent />
    </Suspense>
  );
}
