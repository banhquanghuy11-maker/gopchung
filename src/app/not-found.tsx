import Link from "next/link";
import { Home, SearchX } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-4xl items-center px-4 sm:px-6">
          <BrandLogo />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full text-center space-y-5">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <SearchX className="size-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Không tìm thấy trang này
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Có thể đường dẫn đã bị thay đổi hoặc bạn không có quyền xem quỹ
              này.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              href="/dashboard"
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full sm:w-auto h-12 px-6 text-base font-bold rounded-xl"
              )}
            >
              <Home className="size-4" />
              Về quỹ gia đình
            </Link>
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "w-full sm:w-auto h-12 px-6 text-base font-semibold rounded-xl bg-card"
              )}
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
