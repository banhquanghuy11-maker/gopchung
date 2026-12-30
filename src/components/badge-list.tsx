import { Award, CalendarCheck2, Crown, Sparkles } from "lucide-react";
import type { AchievementBadge, BadgeId } from "@/lib/badges";
import { cn } from "@/lib/utils";

const BADGE_TONES: Record<AchievementBadge["tone"], string> = {
  emerald:
    "border-primary/30 bg-primary/8 text-primary",
  sky: "border-border bg-muted text-foreground",
  amber:
    "border-accent-gold/55 bg-accent-gold/10 text-[#8A6325] dark:text-accent-gold",
  violet:
    "border-accent-gold/45 bg-muted text-foreground",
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
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.06em]",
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
