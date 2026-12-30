"use client";

import * as React from "react";
import { CREATOR } from "@/lib/creator";
import { cn } from "@/lib/utils";

export function CreatorAvatar({ className }: { className?: string }) {
  const [imgLoaded, setImgLoaded] = React.useState(false);

  React.useEffect(() => {
    if (!CREATOR.avatar) {
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    img.onload = () => {
      if (!cancelled) {
        setImgLoaded(true);
      }
    };
    img.onerror = () => {
      if (!cancelled) {
        setImgLoaded(false);
      }
    };
    img.src = CREATOR.avatar;
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      aria-label={CREATOR.name}
      className={cn(
        "relative flex size-20 sm:size-24 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#134E3A] dark:bg-[#16362B] font-display text-[#D4A962] font-semibold text-2xl sm:text-3xl tracking-[-0.02em] ring-1 ring-accent-gold/65 ring-offset-2 ring-offset-background select-none",
        className
      )}
    >
      {imgLoaded ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={CREATOR.avatar}
          alt={CREATOR.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{CREATOR.initials}</span>
      )}
    </div>
  );
}
