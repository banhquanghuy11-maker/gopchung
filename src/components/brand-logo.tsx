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
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/25">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 17.5L9.5 12L13.5 15.5L20 8.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15.5 8.5H20V13"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="12" r="1.5" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[18px] font-bold tracking-[-0.02em]">
          Co<span className="text-primary">Nest</span>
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
