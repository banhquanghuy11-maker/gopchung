import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { CreatorFooter } from "@/components/CreatorFooter";
import { ThemeToggleButton } from "@/components/ThemeProvider";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-3">
            <ThemeToggleButton />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="size-4" />
              Về trang chủ
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              <span aria-hidden="true" className="h-px w-5 bg-accent-gold" />
              <span>CoNest</span>
              <span aria-hidden="true" className="h-px w-5 bg-accent-gold" />
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-foreground leading-tight">
              {title}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {subtitle}
            </p>
          </div>

          {children}

          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground text-center">
            <ShieldCheck className="size-4 text-accent-gold shrink-0" />
            <span>
              Chi tiêu cá nhân luôn được giữ riêng tư, chỉ mình bạn thấy.
            </span>
          </div>
        </div>
      </main>

      <CreatorFooter />
    </div>
  );
}
