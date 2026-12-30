import Link from "next/link";
import { CREATOR } from "@/lib/creator";
import { cn } from "@/lib/utils";

export function CreatorFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "border-t border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90",
        className
      )}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-center text-xs text-slate-500 dark:text-slate-400">
        <span>
          CoNest · Sáng lập &amp; phát triển bởi{" "}
          <Link
            href="/about"
            className="font-semibold text-slate-700 dark:text-slate-200 hover:text-primary dark:hover:text-emerald-400 hover:underline underline-offset-4 transition-colors"
          >
            {CREATOR.name}
          </Link>
        </span>
        <span className="hidden sm:inline text-slate-300 dark:text-slate-700">
          ·
        </span>
        <Link
          href="/about"
          className="text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-emerald-400 hover:underline underline-offset-4 transition-colors"
        >
          Về tác giả
        </Link>
      </div>
    </footer>
  );
}
