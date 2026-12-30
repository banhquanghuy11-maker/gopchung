import { Award, CalendarCheck2, Crown, Sparkles } from "lucide-react";
import type { AchievementBadge, BadgeId } from "@/lib/badges";
import { cn } from "@/lib/utils";

const BADGE_TONES: Record<AchievementBadge["tone"], string> = {
  emerald:
    "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-200",
  sky: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-200",
  amber:
    "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-200",
  violet:
    "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-800/80 dark:bg-violet-950/60 dark:text-violet-200",
};

function BadgeIcon({ id }: { id: BadgeId }) {
  switch (id) {
    case "first-brick":
      return <Sparkles className="size-3.5 shrink-0" />;
    case "steady-rhythm":
      return <CalendarCheck2 className="size-3.5 shrink-0" />;
    case "founder":
      return <Crown className="size-3.5 shrink-0" />;
    default:
      return <Award className="size-3.5 shrink-0" />;
  }
}

export function BadgeList({
  badges,
  emptyText = "Chưa có huy hiệu nào — bắt đầu từ viên gạch đầu tiên nhé!",
}: {
  badges: AchievementBadge[];
  emptyText?: string;
}) {
  if (badges.length === 0) {
    return <p className="text-xs text-muted-foreground">{emptyText}</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {badges.map((badge) => (
        <span
          key={badge.id}
          title={badge.description}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
            BADGE_TONES[badge.tone]
          )}
        >
          <BadgeIcon id={badge.id} />
          {badge.label}
        </span>
      ))}
    </div>
  );
}
