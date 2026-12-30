"use client";

import * as React from "react";
import { BookOpen, HelpCircle, Smartphone } from "lucide-react";
import { useGuide } from "@/components/GuideProvider";
import { cn } from "@/lib/utils";

export function HelpMenuButton({ className }: { className?: string }) {
  const { openOnboarding, openInstallGuide } = useGuide();
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) {
      return;
    }
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title="Hướng dẫn & Cài app"
        aria-label="Hướng dẫn & Cài app"
        aria-expanded={open}
        className={cn(
          "inline-flex size-8 sm:size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted",
          open && "border-primary/40 bg-muted text-primary",
          className
        )}
      >
        <HelpCircle className="size-4" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Hướng dẫn & Cài đặt ứng dụng"
          className="fixed sm:absolute right-3 sm:right-0 top-[68px] sm:top-11 z-50 w-[calc(100vw-24px)] sm:w-64 max-w-xs rounded-2xl border border-border bg-card shadow-[0_12px_32px_-12px_rgba(22,22,20,0.16)] p-1.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              openOnboarding();
            }}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted transition-colors"
          >
            <BookOpen className="size-4 text-primary shrink-0" />
            Xem lại hướng dẫn sử dụng
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              openInstallGuide();
            }}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-foreground hover:bg-muted transition-colors"
          >
            <Smartphone className="size-4 text-primary shrink-0" />
            Hướng dẫn cài app
          </button>
        </div>
      )}
    </div>
  );
}
