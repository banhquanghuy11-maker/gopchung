import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, HeartHandshake, Lock, Users } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { SimpleCalculator } from "@/components/simple-calculator";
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
          "h-10 px-4 text-sm font-bold shadow-sm"
        )}
      >
        Vào quỹ của tôi
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "ghost" }),
          "h-10 px-3.5 text-sm font-semibold"
        )}
      >
        Đăng nhập
      </Link>
      <Link
        href="/register"
        className={cn(
          buttonVariants({ variant: "default" }),
          "h-10 px-4 text-sm font-bold shadow-sm"
        )}
      >
        Đăng ký
      </Link>
    </div>
  );
}

async function HomeCalculatorSlot() {
  const loggedIn = await getIsLoggedIn();
  return (
    <SimpleCalculator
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
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <BrandLogo showSubtitle />
          <Suspense
            fallback={<div className="h-10 w-28 rounded-lg bg-muted/50" />}
          >
            <HomeHeaderNav />
          </Suspense>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-7 sm:py-10 space-y-7">
        {/* Giới thiệu ngắn gọn, thân thiện */}
        <section className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-primary">
            <HeartHandshake className="size-4" />
            Dành cho gia đình, anh chị em &amp; bạn thân
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.2]">
            Cả nhà cùng góp tiền, rõ ràng từng người
          </h1>
          <p className="text-base text-muted-foreground leading-relaxed">
            Ghi lại mỗi lần chuyển khoản, xem ngay ai đã đóng bao nhiêu và biết
            hôm nay mình được tiêu bao nhiêu mỗi ngày.
          </p>
          <p className="text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50/90 border border-emerald-200/80 rounded-xl px-4 py-2.5 inline-block leading-relaxed">
            CoNest là sổ theo dõi minh bạch — tiền thật chuyển thẳng vào tài
            khoản ngân hàng do gia đình tự giữ, ứng dụng không giữ tiền hộ.
          </p>
        </section>

        {/* Công cụ tính nhanh 10 giây */}
        <section>
          <Suspense
            fallback={
              <SimpleCalculator
                ctaHref="/register"
                ctaLabel="Bắt đầu tạo quỹ gia đình miễn phí"
              />
            }
          >
            <HomeCalculatorSlot />
          </Suspense>
        </section>

        {/* 3 lợi ích siêu ngắn */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          <div className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
            <Users className="size-5 text-primary" />
            <p className="font-bold text-sm text-foreground">
              Ai góp bao nhiêu đều rõ
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mỗi người một thẻ riêng, bấm vào là xem lại toàn bộ lịch sử và ảnh
              chuyển khoản.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
            <CheckCircle2 className="size-5 text-primary" />
            <p className="font-bold text-sm text-foreground">
              Xác nhận 1 chạm
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Trưởng quỹ bấm xác nhận khi nhận được tiền, không sợ cộng nhầm hay
              sót khoản.
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4 space-y-1.5">
            <Lock className="size-5 text-primary" />
            <p className="font-bold text-sm text-foreground">
              Chi tiêu cá nhân kín đáo
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Thu nhập và tiền tiêu vặt hằng ngày chỉ mình bạn thấy, không chia
              sẻ với ai.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 bg-card/60">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 py-5 text-center text-xs text-muted-foreground">
          © 2026 CoNest — Quỹ mục tiêu chung cho gia đình.
        </div>
      </footer>
    </div>
  );
}
