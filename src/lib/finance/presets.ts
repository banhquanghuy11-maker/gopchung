import type { GoalMember } from "./simulateGoal";

export interface GoalPreset {
  id: string;
  label: string;
  description: string;
  targetAmount: number;
  initialBalance: number;
  annualInflationRate: number;
  annualYieldRate: number;
  startDate: string;
  members: GoalMember[];
}

export const THREE_SISTERS_HOUSE_PRESET: GoalPreset = {
  id: "three-sisters-house",
  label: "3 chị em xây nhà 1,1 tỷ",
  description:
    "Năm 1–2: 2 chị góp 3,5 tr/người, em SV góp 1 tr. Từ năm 3: 2 chị góp 5 tr/người, em ra trường góp 4,5 tr.",
  targetAmount: 1_100_000_000,
  initialBalance: 0,
  annualInflationRate: 5.0,
  annualYieldRate: 5.5,
  startDate: "2027-01-01",
  members: [
    {
      name: "Chị cả",
      phases: [
        { startMonth: 1, endMonth: 24, monthlyAmount: 3_500_000 },
        { startMonth: 25, endMonth: null, monthlyAmount: 5_000_000 },
      ],
    },
    {
      name: "Chị hai",
      phases: [
        { startMonth: 1, endMonth: 24, monthlyAmount: 3_500_000 },
        { startMonth: 25, endMonth: null, monthlyAmount: 5_000_000 },
      ],
    },
    {
      name: "Em út",
      phases: [
        { startMonth: 1, endMonth: 24, monthlyAmount: 1_000_000 },
        { startMonth: 25, endMonth: null, monthlyAmount: 4_500_000 },
      ],
    },
  ],
};
