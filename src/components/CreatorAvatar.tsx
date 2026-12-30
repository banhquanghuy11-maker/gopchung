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
        "relative flex size-24 sm:size-28 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-600 to-slate-700 text-white font-bold text-2xl sm:text-3xl tracking-tight shadow-md ring-4 ring-white dark:ring-slate-900 select-none",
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
