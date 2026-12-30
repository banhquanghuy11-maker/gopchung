import { Suspense } from "react";
import Link from "next/link";
import { Landmark, Lock, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { CreatorFooter } from "@/components/CreatorFooter";
import { HomeDreamExperience } from "@/components/home-dream-experience";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { buttonVariants } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/utils/supabase/env";
import { createClient } from "@/utils/supabase/server";
import { cn } from "@/lib/utils";

async function getIsLoggedIn(): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return false;
  }
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return Boolean(user);
  } catch {
    return false;
  }
}

async function HomeHeaderNav() {
  const loggedIn = await getIsLoggedIn();

  if (loggedIn) {
    return (
      <Link
        href="/dashboard"
        className={cn(
          buttonVariants({ variant: "default" }),
          "h-10 px-4 text-sm font-semibold rounded-xl"
        )}
      >
        Vào quỹ của tôi
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "h-10 px-2.5 sm:px-3.5 text-xs sm:text-sm font-medium rounded-xl"
        )}
      >
        Đăng nhập
      </Link>
      <Link
        href="/register"
        className={cn(
          buttonVariants({ variant: "default" }),
          "h-10 px-3 sm:px-4 text-xs sm:text-sm font-semibold rounded-xl"
        )}
      >
        Đăng ký
      </Link>
    </div>
  );
}

async function HomeExperienceSlot() {
  const loggedIn = await getIsLoggedIn();
  return (
    <HomeDreamExperience
      ctaHref={loggedIn ? "/dashboard" : "/register"}
      ctaLabel={
        loggedIn
          ? "Mở quỹ gia đình của tôi"
          : "Bắt đầu tạo quỹ gia đình miễn phí"
      }
    />
  );
}

export default function HomePage() {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <BrandLogo showSubtitle />
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/about"
              className="hidden sm:inline-flex items-center rounded-xl px-2.5 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              Câu chuyện
            </Link>
            <ThemeToggleButton className="size-10 sm:size-9" />
            <Suspense
              fallback={
                <div className="h-10 w-24 sm:w-28 rounded-xl bg-muted" />
              }
            >
              <HomeHeaderNav />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-9 sm:py-16 space-y-12 sm:space-y-16">
        {/* Hero biên tập: thoáng, có chiều sâu, số dư và gia đình làm trung tâm */}
        <section className="text-center space-y-4 sm:space-y-5 max-w-3xl mx-auto">
          <div className="inline-flex items-center justify-center gap-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            <span aria-hidden="true" className="h-px w-7 bg-accent-gold" />
            <span>Sổ quỹ gia đình minh bạch</span>
            <span aria-hidden="true" className="h-px w-7 bg-accent-gold" />
          </div>
          <h1 className="font-display text-[32px] sm:text-5xl lg:text-6xl font-semibold leading-[1.12] tracking-[-0.02em] text-foreground">
            Cả nhà cùng góp tiền,{" "}
            <em className="italic font-medium text-primary">
              rõ ràng từng người
            </em>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground leading-relaxed max-w-xl mx-auto">
            Ghi lại mỗi lần chuyển khoản, tự tạo mã VietQR miễn phí, xem rõ ai đã
            góp bao nhiêu và biết hôm nay mình được tiêu bao nhiêu mỗi ngày.
          </p>
        </section>

        {/* 4 thẻ ước mơ + Công cụ tính nhanh 10 giây */}
        <Suspense
          fallback={
            <HomeDreamExperience
              ctaHref="/register"
              ctaLabel="Bắt đầu tạo quỹ gia đình miễn phí"
            />
          }
        >
          <HomeExperienceSlot />
        </Suspense>

        {/* Minh bạch & An tâm */}
        <section className="rounded-2xl border border-border bg-card p-6 sm:p-10 space-y-7">
          <div className="text-center space-y-2 max-w-xl mx-auto">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-gold">
              Nguyên tắc vận hành
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
              Minh bạch &amp; An tâm
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              CoNest là sổ theo dõi minh bạch — tiền thật chuyển thẳng vào tài
              khoản ngân hàng do gia đình tự giữ, ứng dụng không giữ tiền hộ.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border">
            <div className="py-5 md:py-0 md:pr-7 first:pt-0 space-y-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-muted text-primary">
                <Sparkles className="size-4" />
              </span>
              <h3 className="font-display text-lg font-semibold text-foreground">
                Miễn phí trọn đời
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Tạo quỹ, mời người nhà bằng link 1 chạm và tạo mã VietQR đều
                không mất phí.
              </p>
            </div>

            <div className="py-5 md:py-0 md:px-7 space-y-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-muted text-accent-gold">
                <Landmark className="size-4" />
              </span>
              <h3 className="font-display text-lg font-semibold text-foreground">
                Không giữ tiền hộ
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Tiền thật nằm an toàn tại tài khoản ngân hàng của gia đình bạn.
                CoNest chỉ ghi nhận và đối chiếu minh bạch.
              </p>
            </div>

            <div className="py-5 md:py-0 md:pl-7 last:pb-0 space-y-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl border border-border bg-muted text-primary">
                <Lock className="size-4" />
              </span>
              <h3 className="font-display text-lg font-semibold text-foreground">
                Thu nhập cá nhân riêng tư
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Lương tháng và tiền tiêu vặt hằng ngày chỉ mình bạn thấy, không
                bao giờ chia sẻ sang quỹ chung.
              </p>
            </div>
          </div>
        </section>
      </main>

      <CreatorFooter />
    </div>
  );
}
