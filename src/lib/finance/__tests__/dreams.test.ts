import { describe, expect, it } from "vitest";
import {
  DREAM_PRESETS,
  getDreamByCategory,
  isAllowedCoverImage,
  resolveGoalCover,
} from "../../dreams";

describe("dreams helpers", () => {
  it("có đủ 4 mẫu ước mơ kèm ảnh bìa và số tiền gợi ý", () => {
    expect(DREAM_PRESETS).toHaveLength(4);
    expect(getDreamByCategory("house").suggestedAmount).toBe(1_100_000_000);
    expect(getDreamByCategory("apartment").suggestedAmount).toBe(2_200_000_000);
    expect(getDreamByCategory("car").suggestedAmount).toBe(750_000_000);
    expect(getDreamByCategory("dream").suggestedAmount).toBe(150_000_000);
    expect(getDreamByCategory("unknown").id).toBe("house");
  });

  it("resolveGoalCover và isAllowedCoverImage xác thực an toàn", () => {
    expect(resolveGoalCover("/covers/car.png", "house")).toBe("/covers/car.png");
    expect(resolveGoalCover("", "apartment")).toBe("/covers/apartment.png");
    expect(
      resolveGoalCover("https://example.supabase.co/storage/v1/object/public/goal-covers/a/b.png", "house")
    ).toBe("https://example.supabase.co/storage/v1/object/public/goal-covers/a/b.png");

    expect(isAllowedCoverImage("/covers/house.png")).toBe(true);
    expect(isAllowedCoverImage("https://example.com/a.png")).toBe(true);
    expect(isAllowedCoverImage("javascript:alert(1)")).toBe(false);
    expect(isAllowedCoverImage("/evil/path.png")).toBe(false);
  });
});
