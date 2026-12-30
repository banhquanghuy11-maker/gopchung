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
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 px-4 sm:px-6">
          <BrandLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggleButton />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <ArrowLeft className="size-4" />
              Quay lại CoNest
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* 1. Thẻ Tác giả (Creator Hero) */}
        <Card className="overflow-hidden rounded-3xl p-0 gap-0 shadow-sm border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="h-24 sm:h-28 bg-gradient-to-r from-emerald-600 via-teal-600 to-slate-700" />
          <CardContent className="px-6 sm:px-8 pb-7">
            <div className="-mt-12 sm:-mt-14 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
                <CreatorAvatar />
                <div className="space-y-1 pb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      {CREATOR.name}
                    </h1>
                    <Badge className="bg-emerald-100 text-emerald-900 border border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800 font-semibold">
                      {CREATOR.appVersion}
                    </Badge>
                  </div>
                  <p className="text-sm sm:text-base font-semibold text-primary">
                    {CREATOR.role}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                    {CREATOR.subtitle}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-6">
              {CREATOR.socials.github && (
                <a
                  href={CREATOR.socials.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "h-10 rounded-xl px-4 font-semibold"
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
                    "h-10 rounded-xl px-4 font-semibold bg-white dark:bg-slate-800"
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
                      "h-10 rounded-xl px-4 font-semibold bg-white dark:bg-slate-800"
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
                  "h-10 rounded-xl px-4 font-semibold sm:ml-auto"
                )}
              >
                <ArrowLeft className="size-4" />
                Về trang chủ
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* 2. Câu chuyện ra đời CoNest */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="space-y-3">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <HeartHandshake className="size-5 text-primary" />
              Câu chuyện ra đời CoNest
            </h2>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
              {CREATOR.bio}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                <Landmark className="size-5" />
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Minh bạch tuyệt đối
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tiền thật chuyển thẳng vào tài khoản ngân hàng của gia đình —
                ứng dụng không giữ tiền hộ, mọi khoản góp đều lưu rõ lịch sử.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300">
                <Lock className="size-5" />
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Riêng tư nghiêm ngặt
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Thu nhập và chi tiêu cá nhân được tách biệt nghiêm ngặt bằng
                chính sách RLS của Supabase — chỉ một mình bạn xem được.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 p-5 space-y-2">
              <span className="flex size-10 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300">
                <Sparkles className="size-5" />
              </span>
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
                Đơn giản cho mọi thế hệ
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Chữ rõ, nút to, không từ ngữ tài chính phức tạp — từ ba mẹ đến
                anh chị em đều mở điện thoại dùng được ngay.
              </p>
            </div>
          </div>
        </section>

        {/* 3. Hành trình phiên bản (Changelog gọn) */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5 shadow-xs">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            Hành trình phiên bản
          </h2>

          <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-2.5 space-y-6">
            {CREATOR_CHANGELOG.map((item) => (
              <li key={item.version} className="pl-6 relative">
                <span className="absolute -left-[7px] top-1.5 size-3.5 rounded-full border-2 border-white dark:border-slate-900 bg-primary shadow-xs" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold rounded-full bg-primary/10 text-primary px-2.5 py-0.5">
                      {item.version}
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Công nghệ xây dựng & Góp ý trực tiếp */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="rounded-3xl shadow-xs border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
            <CardContent className="p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Công nghệ xây dựng
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Thiết kế theo hướng gọn nhẹ, bền vững và tối ưu chi phí để duy
                trì lâu dài cho cộng đồng.
              </p>
              <div className="flex flex-wrap gap-2">
                {CREATOR_TECH_STACK.map((tech) => (
                  <Badge
                    key={tech}
                    variant="secondary"
                    className="rounded-full px-3 py-1 text-xs font-semibold"
                  >
                    {tech}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-3xl shadow-xs border-emerald-200/80 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35">
            <CardContent className="p-6 space-y-4 flex flex-col justify-between h-full">
              <div className="space-y-2">
                <h2 className="text-lg font-bold text-emerald-950 dark:text-emerald-100 flex items-center gap-2">
                  <MessageSquareHeart className="size-5 text-primary shrink-0" />
                  Góp ý tính năng hoặc báo lỗi trực tiếp cho Huy
                </h2>
                <p className="text-xs sm:text-sm text-emerald-900/85 dark:text-emerald-200/85 leading-relaxed">
                  Mọi ý tưởng giúp trải nghiệm gia đình dễ dùng hơn đều được đọc
                  trực tiếp và ưu tiên cập nhật.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={feedbackMailto}
                  className={cn(
                    buttonVariants({ variant: "default", size: "sm" }),
                    "h-10 rounded-xl px-4 font-bold"
                  )}
                >
                  <Mail className="size-4" />
                  Gửi góp ý qua email
                </a>
                {CREATOR.socials.github && (
                  <a
                    href={CREATOR.socials.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "h-10 rounded-xl px-4 font-semibold bg-white dark:bg-slate-900"
                    )}
                  >
                    <GithubIcon className="size-4" />
                    GitHub
                  </a>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      <CreatorFooter />
    </div>
  );
}
