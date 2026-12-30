import Link from "next/link";
import { cn } from "@/lib/utils";

export function BrandLogo({
  href = "/",
  className,
  showSubtitle = false,
}: {
  href?: string;
  className?: string;
  showSubtitle?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground hover:opacity-90 transition-opacity",
        className
      )}
    >
      <span className="flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground border border-primary/15">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 17.5L9.5 12L13.5 15.5L20 8.5"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 8.5H20V13"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="12" r="1.5" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display inline-flex items-baseline text-[20px] sm:text-[21px] font-semibold tracking-[-0.02em] text-foreground">
          CoNest
          <span
            aria-hidden="true"
            className="ml-0.5 inline-block size-1.5 rounded-full bg-accent-gold"
          />
        </span>
        {showSubtitle && (
          <span className="text-[11px] font-medium text-muted-foreground mt-0.5 whitespace-nowrap">
            Quỹ mục tiêu chung cho gia đình
          </span>
        )}
      </span>
    </Link>
  );
}
