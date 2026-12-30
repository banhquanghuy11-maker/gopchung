export type DreamCategory = "house" | "apartment" | "car" | "dream";

export interface DreamPreset {
  id: DreamCategory;
  label: string;
  shortLabel: string;
  tagline: string;
  coverImage: string;
  suggestedAmount: number;
  suggestedPeople: number;
  suggestedMonthly: number;
  gradientClass: string;
}

export const DREAM_PRESETS: DreamPreset[] = [
  {
    id: "house",
    label: "Xây nhà cho ba mẹ",
    shortLabel: "Xây nhà",
    tagline: "Góp từng viên gạch, sớm có tổ ấm khang trang.",
    coverImage: "/covers/house.png",
    suggestedAmount: 1_100_000_000,
    suggestedPeople: 3,
    suggestedMonthly: 15_000_000,
    gradientClass: "from-emerald-700 via-emerald-600 to-teal-700",
  },
  {
    id: "apartment",
    label: "Mua căn hộ chung cư",
    shortLabel: "Căn hộ",
    tagline: "Chủ động kế hoạch trả trước và an cư dài lâu.",
    coverImage: "/covers/apartment.png",
    suggestedAmount: 2_200_000_000,
    suggestedPeople: 2,
    suggestedMonthly: 25_000_000,
    gradientClass: "from-sky-700 via-cyan-700 to-teal-800",
  },
  {
    id: "car",
    label: "Sắm xe gia đình",
    shortLabel: "Xe gia đình",
    tagline: "Những chuyến đi xa cùng ba mẹ thật êm ái.",
    coverImage: "/covers/car.png",
    suggestedAmount: 750_000_000,
    suggestedPeople: 2,
    suggestedMonthly: 15_000_000,
    gradientClass: "from-slate-700 via-slate-600 to-emerald-800",
  },
  {
    id: "dream",
    label: "Du lịch & Ước mơ khác",
    shortLabel: "Ước mơ khác",
    tagline: "Kỳ nghỉ sum họp hay bất kỳ cột mốc đáng nhớ nào.",
    coverImage: "/covers/dream.png",
    suggestedAmount: 150_000_000,
    suggestedPeople: 4,
    suggestedMonthly: 10_000_000,
    gradientClass: "from-amber-600 via-orange-600 to-rose-700",
  },
];

export function getDreamByCategory(
  category: string | null | undefined
): DreamPreset {
  return (
    DREAM_PRESETS.find((item) => item.id === category) ?? DREAM_PRESETS[0]
  );
}

export function resolveGoalCover(
  coverImage: string | null | undefined,
  category: string | null | undefined
): string {
  const trimmed = coverImage?.trim();
  if (trimmed && (trimmed.startsWith("/covers/") || trimmed.startsWith("https://") || trimmed.startsWith("http://"))) {
    return trimmed;
  }
  return getDreamByCategory(category).coverImage;
}

export function isAllowedCoverImage(value: string | null | undefined): boolean {
  if (!value) {
    return true;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }
  if (/^\/covers\/(house|apartment|car|dream)\.png$/.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}
