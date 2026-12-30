"use client";

import * as React from "react";
import { getDreamByCategory, resolveGoalCover } from "@/lib/dreams";
import { cn } from "@/lib/utils";

interface GoalCoverBannerProps {
  coverImage?: string | null;
  category?: string | null;
  alt: string;
  className?: string;
  children?: React.ReactNode;
}

export function GoalCoverBanner({
  coverImage,
  category,
  alt,
  className,
  children,
}: GoalCoverBannerProps) {
  const dream = getDreamByCategory(category);
  const src = resolveGoalCover(coverImage, category);
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  const showImage = failedSrc !== src;

  return (
    <div
      className={cn(
        "relative w-full overflow-hidden bg-gradient-to-br",
        dream.gradientClass,
        className
      )}
    >
      {showImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover transition-transform duration-500"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#111110]/85 via-[#111110]/28 to-transparent"
      />
      {children}
    </div>
  );
}
