import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCurrentAdminUser } from "@/lib/adminAuth";

async function AdminGate({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdminUser();
  if (!admin) {
    notFound();
  }
  return <>{children}</>;
}

function AdminGateSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 animate-pulse">
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="h-12 w-64 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-24 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<AdminGateSkeleton />}>
      <AdminGate>{children}</AdminGate>
    </Suspense>
  );
}
