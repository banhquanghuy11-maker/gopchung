import { Suspense } from "react";
import Link from "next/link";
import { HeartHandshake, Landmark, Lock, Sparkles } from "lucide-react";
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
          "h-10 px-4 text-sm font-bold shadow-sm rounded-xl"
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
          "h-10 px-2.5 sm:px-3.5 text-xs sm:text-sm font-semibold rounded-xl"
        )}
      >
        Đăng nhập
      </Link>
      <Link
        href="/register"
        className={cn(
          buttonVariants({ variant: "default" }),
          "h-10 px-3 sm:px-4 text-xs sm:text-sm font-bold shadow-sm rounded-xl"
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
    <div className="min-h-dvh flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <BrandLogo showSubtitle />
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/about"
              className="hidden sm:inline-flex items-center rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              Câu chuyện
            </Link>
            <ThemeToggleButton className="size-10 sm:size-9" />
            <Suspense
              fallback={
                <div className="h-10 w-24 sm:w-28 rounded-xl bg-slate-100 dark:bg-slate-800" />
              }
            >
              <HomeHeaderNav />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-12 space-y-8 sm:space-y-12">
        {/* Hero thoáng, hiện đại, tương phản rõ */}
        <section className="text-center space-y-3.5 sm:space-y-4 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200">
            <HeartHandshake className="size-4 shrink-0" />
            Dành cho gia đình, anh chị em &amp; ba mẹ
          </div>
          <h1 className="text-2xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.18]">
            Cả nhà cùng góp tiền,{" "}
            <span className="text-primary">rõ ràng từng người</span>
          </h1>
          <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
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
        <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="text-center space-y-1.5 max-w-xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
              Minh bạch &amp; An tâm
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              CoNest là sổ theo dõi minh bạch — tiền thật chuyển thẳng vào tài
              khoản ngân hàng do gia đình tự giữ, ứng dụng không giữ tiền hộ.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                <Sparkles className="size-5" />
              </span>
              <p className="font-bold text-base text-slate-900 dark:text-slate-100">
                Miễn phí
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tạo quỹ, mời người nhà bằng link 1 chạm và tạo mã VietQR đều
                không mất phí.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                <Landmark className="size-5" />
              </span>
              <p className="font-bold text-base text-slate-900 dark:text-slate-100">
                Không giữ tiền hộ
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tiền thật nằm an toàn tại tài khoản ngân hàng của gia đình bạn.
                CoNest chỉ ghi nhận và đối chiếu minh bạch.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                <Lock className="size-5" />
              </span>
              <p className="font-bold text-base text-slate-900 dark:text-slate-100">
                Thu nhập cá nhân riêng tư tuyệt đối
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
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
