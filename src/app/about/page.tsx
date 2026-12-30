import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  AtSign,
  ExternalLink,
  Globe,
  HeartHandshake,
  Landmark,
  Lock,
  Mail,
  MessageSquareHeart,
  Sparkles,
} from "lucide-react";

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}
import { AboutFeedbackAction } from "@/components/AboutFeedbackAction";
import { BrandLogo } from "@/components/brand-logo";
import { CreatorAvatar } from "@/components/CreatorAvatar";
import { CreatorFooter } from "@/components/CreatorFooter";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  CREATOR,
  CREATOR_CHANGELOG,
  CREATOR_TECH_STACK,
} from "@/lib/creator";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Về tác giả & Câu chuyện CoNest",
  description: `Câu chuyện ra đời ứng dụng quỹ gia đình CoNest, được sáng lập và phát triển bởi ${CREATOR.name}.`,
};

export default function AboutPage() {
  const feedbackMailto = `mailto:${CREATOR.socials.email}?subject=${encodeURIComponent("[CoNest] Góp ý tính năng")}`;

  const socialDefs: Array<{
    key: string;
    label: string;
    href: string;
    icon: typeof Globe;
  }> = [
    {
      key: "linkedin",
      label: "LinkedIn",
      href: CREATOR.socials.linkedin,
      icon: ExternalLink,
    },
    {
      key: "threads",
      label: "Threads",
      href: CREATOR.socials.threads,
      icon: AtSign,
    },
    {
      key: "facebook",
      label: "Facebook",
      href: CREATOR.socials.facebook,
      icon: ExternalLink,
    },
    {
      key: "portfolio",
      label: "Portfolio",
      href: CREATOR.socials.portfolio,
      icon: Globe,
    },
  ];
  const extraSocials = socialDefs.filter((item) => item.href.trim().length > 0);

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-14 sm:h-16 max-w-4xl items-center justify-between gap-2 px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggleButton />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="size-4" />
              Quay lại CoNest
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 sm:px-6 py-10 sm:py-16 space-y-12 sm:space-y-14">
        {/* 1. Chân dung Tác giả — Editorial Masthead */}
        <section className="space-y-6 pb-10 border-b border-border">
          <div className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span aria-hidden="true" className="h-px w-6 bg-accent-gold" />
            <span>Câu chuyện sáng lập · {CREATOR.appVersion}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
            <CreatorAvatar />
            <div className="space-y-1.5">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-foreground leading-[1.15]">
                {CREATOR.name}
              </h1>
              <p className="text-sm sm:text-base font-medium text-primary">
                {CREATOR.role}
              </p>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {CREATOR.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {CREATOR.socials.github && (
              <a
                href={CREATOR.socials.github}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "h-9 rounded-xl px-4 font-semibold"
                )}
              >
                <GithubIcon className="size-4" />
                GitHub
              </a>
            )}

            {CREATOR.socials.email && (
              <a
                href={`mailto:${CREATOR.socials.email}`}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "h-9 rounded-xl px-4 font-medium bg-card"
                )}
              >
                <Mail className="size-4" />
                Gửi email
              </a>
            )}

            {extraSocials.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.key}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-9 rounded-xl px-4 font-medium bg-card"
                  )}
                >
                  <Icon className="size-4" />
                  {item.label}
                </a>
              );
            })}

            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "h-9 rounded-xl px-3 font-medium text-muted-foreground sm:ml-auto"
              )}
            >
              <ArrowLeft className="size-4" />
              Về trang chủ
            </Link>
          </div>
        </section>

        {/* 2. Bài viết biên tập: Câu chuyện ra đời CoNest */}
        <article className="space-y-8">
          <div className="space-y-4">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground flex items-center gap-2.5">
              <HeartHandshake className="size-5 text-accent-gold shrink-0" />
              Câu chuyện ra đời CoNest
            </h2>
            <p className="text-base sm:text-[17px] text-foreground/90 leading-[1.8]">
              {CREATOR.bio}
            </p>
          </div>

          <div className="divide-y divide-border border-y border-border">
            <div className="py-5 flex items-start gap-4">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary">
                <Landmark className="size-4" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Minh bạch tuyệt đối
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Tiền thật chuyển thẳng vào tài khoản ngân hàng của gia đình —
                  ứng dụng không giữ tiền hộ, mọi khoản góp đều lưu rõ lịch sử.
                </p>
              </div>
            </div>

            <div className="py-5 flex items-start gap-4">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-accent-gold">
                <Lock className="size-4" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Riêng tư nghiêm ngặt
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Thu nhập và chi tiêu cá nhân được tách biệt nghiêm ngặt bằng
                  chính sách RLS của Supabase — chỉ một mình bạn xem được.
                </p>
              </div>
            </div>

            <div className="py-5 flex items-start gap-4">
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary">
                <Sparkles className="size-4" />
              </span>
              <div className="space-y-1">
                <h3 className="font-display text-lg font-semibold text-foreground">
                  Đơn giản cho mọi thế hệ
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Chữ rõ, nút to, không từ ngữ tài chính phức tạp — từ ba mẹ đến
                  anh chị em đều mở điện thoại dùng được ngay.
                </p>
              </div>
            </div>
          </div>
        </article>

        {/* 3. Hành trình phiên bản (Changelog đường thời gian mảnh màu vàng đồng) */}
        <section className="space-y-6">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-gold">
              Nhật ký phát triển
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-foreground">
              Hành trình phiên bản
            </h2>
          </div>

          <ol className="relative border-l border-accent-gold/55 ml-2 space-y-7">
            {CREATOR_CHANGELOG.map((item) => (
              <li key={item.version} className="pl-6 relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-[5px] top-1.5 size-2.5 rounded-full bg-accent-gold ring-4 ring-background"
                />
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[11px] font-semibold rounded-md border border-border bg-muted text-foreground px-2 py-0.5">
                      {item.version}
                    </span>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-foreground">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Công nghệ xây dựng & Góp ý trực tiếp */}
        <section className="space-y-8 pt-6 border-t border-border">
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold text-foreground">
              Công nghệ xây dựng
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Thiết kế theo hướng gọn nhẹ, bền vững và tối ưu chi phí để duy trì
              lâu dài cho cộng đồng.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {CREATOR_TECH_STACK.map((tech) => (
                <Badge key={tech} variant="default" className="px-2.5 py-1">
                  {tech}
                </Badge>
              ))}
            </div>
          </div>

          <Card className="relative overflow-hidden rounded-2xl border border-border bg-card p-0 gap-0">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-[2px] bg-accent-gold"
            />
            <CardContent className="p-6 pl-7 space-y-4">
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-semibold text-foreground flex items-center gap-2">
                  <MessageSquareHeart className="size-5 text-accent-gold shrink-0" />
                  Góp ý tính năng hoặc báo lỗi trực tiếp cho Huy
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Mọi ý tưởng giúp trải nghiệm gia đình dễ dùng hơn đều được đọc
                  trực tiếp và ưu tiên cập nhật.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <AboutFeedbackAction mailtoHref={feedbackMailto} />
                {CREATOR.socials.github && (
                  <a
                    href={CREATOR.socials.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-10 rounded-xl px-4 font-medium bg-card"
                    )}
                  >
                    <GithubIcon className="size-4" />
                    GitHub
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        </section>
      </main>

      <CreatorFooter />
    </div>
  );
}
