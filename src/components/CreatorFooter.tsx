import Link from "next/link";
import { CREATOR } from "@/lib/creator";
import { cn } from "@/lib/utils";

export function CreatorFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "border-t border-border/80 bg-background/85",
        className
      )}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 text-center text-xs text-muted-foreground">
        <span>
          CoNest · Sáng lập &amp; phát triển bởi{" "}
          <Link
            href="/about"
            className="font-semibold text-foreground hover:text-primary hover:underline underline-offset-4 transition-colors"
          >
            {CREATOR.name}
          </Link>
        </span>
        <span className="hidden sm:inline text-border">
          ·
        </span>
        <Link
          href="/about"
          className="text-muted-foreground hover:text-primary hover:underline underline-offset-4 transition-colors"
        >
          Về tác giả
        </Link>
      </div>
    </footer>
  );
}
