"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type UserAvatarSize = "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<UserAvatarSize, string> = {
  sm: "size-7 text-[11px]",
  md: "size-9 text-xs",
  lg: "size-12 text-base",
  xl: "size-20 sm:size-24 text-2xl sm:text-3xl",
};

const PASTEL_PALETTES = [
  "bg-emerald-100 text-emerald-800 border-emerald-200/80",
  "bg-sky-100 text-sky-800 border-sky-200/80",
  "bg-amber-100 text-amber-800 border-amber-200/80",
  "bg-rose-100 text-rose-800 border-rose-200/80",
  "bg-violet-100 text-violet-800 border-violet-200/80",
  "bg-teal-100 text-teal-800 border-teal-200/80",
  "bg-indigo-100 text-indigo-800 border-indigo-200/80",
  "bg-orange-100 text-orange-800 border-orange-200/80",
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getAvatarInitials(name: string | null | undefined): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) {
    return "CN";
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const first = parts[0][0] ?? "";
  const last = parts[parts.length - 1][0] ?? "";
  return `${first}${last}`.toUpperCase();
}

interface UserAvatarProps {
  userId?: string | null;
  name?: string | null;
  avatarUrl?: string | null;
  size?: UserAvatarSize;
  className?: string;
}

export function UserAvatar({
  userId,
  name,
  avatarUrl,
  size = "md",
  className,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null);
  const cleanUrl = avatarUrl?.trim() || null;
  const showImage = Boolean(cleanUrl && failedUrl !== cleanUrl);

  const seed = userId?.trim() || name?.trim() || "conest";
  const paletteClass = PASTEL_PALETTES[hashString(seed) % PASTEL_PALETTES.length];
  const initials = getAvatarInitials(name);

  if (showImage && cleanUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cleanUrl}
        alt={name || "Ảnh đại diện"}
        onError={() => setFailedUrl(cleanUrl)}
        className={cn(
          "rounded-full object-cover border border-border/70 shrink-0 bg-muted",
          SIZE_CLASSES[size],
          className
        )}
      />
    );
  }

  return (
    <span
      aria-label={name || "Ảnh đại diện"}
      className={cn(
        "inline-flex items-center justify-center rounded-full border font-bold select-none shrink-0",
        paletteClass,
        SIZE_CLASSES[size],
        className
      )}
    >
      {initials}
    </span>
  );
}
