import { resolveEntryType, toMonthYear } from "@/lib/finance/goalHelpers";
import { formatVND } from "@/lib/format";
import type { LedgerEntryRow } from "@/types/database";

export const REMINDER_TONE_STORAGE_KEY = "conest_reminder_tone";

export type ReminderTone = "warm" | "practical" | "off";
export type InsightIconKind = "sparkles" | "heart" | "calendar" | "lightbulb";
export type InsightContext = "dashboard" | "goal" | "budget";
export type InsightCategory =
  | "reminder"
  | "progress"
  | "dream"
  | "budget"
  | "time"
  | "tip";

export interface MotivationInput {
  context: InsightContext;
  tone: ReminderTone;
  now?: Date;
  seed?: string;
  variantOffset?: number;
  hideAmounts?: boolean;
  // Thông tin quỹ (dùng cho /goals/[id] và /dashboard)
  goalName?: string;
  category?: string | null;
  progressPercent?: number;
  remainingAmount?: number;
  reminderDay?: number | null;
  hasContributedThisMonth?: boolean;
  // Thông tin chi tiêu cá nhân (/budget)
  budgetStatus?: "SAFE" | "WARNING" | "OVER_BUDGET";
  dailySafeLimit?: number;
  hasBudgetSetup?: boolean;
}

export interface MotivationResult {
  text: string;
  icon: InsightIconKind;
  category: InsightCategory;
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function pickFromList<T>(list: readonly T[], seedKey: string, offset: number): T {
  const index = (stableHash(seedKey) + Math.max(0, Math.floor(offset))) % list.length;
  return list[index];
}

function maskAmount(amount: number, hideAmounts?: boolean): string {
  return hideAmounts ? "•••" : formatVND(amount);
}

/**
 * Đếm chuỗi tháng liên tiếp gần nhất có ít nhất 1 khoản CONTRIBUTION đã VERIFIED.
 * Chấp nhận tháng hiện tại chưa góp nếu tháng trước đã góp (xử lý chuẩn ranh giới T12 -> T1).
 */
export function calculateMonthlyStreak(
  entries: Array<
    Pick<LedgerEntryRow, "amount" | "status" | "transaction_date"> &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >,
  now = new Date()
): number {
  const activeMonths = new Set<string>();
  for (const entry of entries) {
    if (entry.status !== "VERIFIED") {
      continue;
    }
    if (resolveEntryType(entry) !== "CONTRIBUTION") {
      continue;
    }
    const rawAmount = Math.round(Number(entry.amount) || 0);
    if (rawAmount <= 0) {
      continue;
    }
    const monthKey = String(entry.transaction_date).slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      activeMonths.add(monthKey);
    }
  }

  if (activeMonths.size === 0) {
    return 0;
  }

  let cursor = new Date(now.getFullYear(), now.getMonth(), 1);
  if (!activeMonths.has(toMonthYear(cursor))) {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    if (!activeMonths.has(toMonthYear(cursor))) {
      return 0;
    }
  }

  let streak = 0;
  while (activeMonths.has(toMonthYear(cursor))) {
    streak += 1;
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    if (streak > 240) {
      break;
    }
  }

  return streak;
}

/**
 * Ước tính số ngày rút ngắn về đích từ 1 khoản đóng góp và tốc độ góp trung bình/tháng.
 * Trả null nếu chưa đủ dữ liệu (không bao giờ bịa con số).
 */
export function estimateDaysSaved(
  amount: number,
  avgMonthlyPace: number
): number | null {
  const safeAmount = Number(amount);
  const safePace = Number(avgMonthlyPace);
  if (
    !Number.isFinite(safeAmount) ||
    !Number.isFinite(safePace) ||
    safeAmount <= 0 ||
    safePace <= 0
  ) {
    return null;
  }
  const days = Math.round(safeAmount / (safePace / 30));
  return days > 0 ? days : null;
}

type ToneMessages = Record<"warm" | "practical", readonly string[]>;

const PROGRESS_MESSAGES: Record<
  "start" | "early" | "mid" | "near" | "done",
  ToneMessages
> = {
  start: {
    warm: [
      "Mỗi viên gạch đầu tiên đều đáng quý. Cả nhà cứ thong thả giữ nhịp nhé.",
      "Khởi đầu nhẹ nhàng nhưng bền bỉ rồi sẽ thành tổ ấm lớn.",
    ],
    practical: [
      "Giai đoạn khởi động: duy trì đều mỗi tháng là quan trọng nhất.",
      "Bắt đầu sớm giúp áp lực từng tháng nhẹ hơn nhiều.",
    ],
  },
  early: {
    warm: [
      "Chặng đường đã thành hình rõ rệt rồi, cả nhà đang đi rất đúng hướng.",
      "Từng khoản góp đều đặn đang gom góp sự yên tâm cho cả gia đình.",
    ],
    practical: [
      "Đã qua bước khởi đầu. Tiếp tục giữ nhịp góp ổn định theo kế hoạch.",
      "Tích lũy tăng đều — duy trì thói quen tách quỹ đầu tháng.",
    ],
  },
  mid: {
    warm: [
      "Đã qua nửa chặng rồi! Mỗi tháng trôi qua, giấc mơ cả nhà lại gần thêm một bước.",
      "Nhìn lại đã đi được quá nửa đường — cảm ơn sự đồng lòng của mọi người.",
    ],
    practical: [
      "Đã vượt mốc 50%. Giữ tốc độ hiện tại là kịp tiến độ dự kiến.",
      "Nửa sau chặng đường thường dễ bám đích hơn nhờ đà tích lũy sẵn có.",
    ],
  },
  near: {
    warm: [
      "Sắp chạm đích rồi! Cả nhà chuẩn bị đón thành quả xứng đáng nhé.",
      "Chỉ còn một đoạn ngắn nữa thôi, giữ nhịp êm ái để về đích trọn vẹn.",
    ],
    practical: [
      "Đã đạt trên 80% mục tiêu. Ưu tiên ổn định nguồn tiền cho chặng cuối.",
      "Sát mốc 100% — có thể rà soát sớm kế hoạch giải ngân.",
    ],
  },
  done: {
    warm: [
      "Chúc mừng cả nhà đã chạm đủ mục tiêu! Thật tự hào vì sự đồng hành này.",
      "Ước mơ đã trọn vẹn — cả nhà nhớ lưu lại ảnh tổng kết làm kỷ niệm nhé.",
    ],
    practical: [
      "Mục tiêu đã đạt 100%. Có thể xuất báo cáo hoặc chuyển quỹ sang Lưu trữ.",
      "Hoàn thành kế hoạch tích lũy. Sẵn sàng cho bước giải ngân.",
    ],
  },
};

const DREAM_MESSAGES: Record<string, ToneMessages> = {
  house: {
    warm: [
      "Mỗi lần góp là một góc nhỏ yên bình hơn cho ngôi nhà tương lai của ba mẹ.",
      "Nhà không chỉ xây từ gạch đá mà từ sự đồng lòng của anh chị em.",
    ],
    practical: [
      "Quỹ xây nhà: nên giữ khoản dự phòng nhỏ khi bước vào thi công.",
      "Chia nhỏ theo mốc móng – phần thô – hoàn thiện giúp dễ bám tiến độ.",
    ],
  },
  apartment: {
    warm: [
      "Từng tháng để dành hôm nay là chìa khóa cho căn nhà đầu tiên đầy ấm áp.",
      "Chậm mà chắc, sớm thôi cả nhà sẽ có không gian riêng thật thoải mái.",
    ],
    practical: [
      "Quỹ mua căn hộ: mục tiêu vốn trả trước ổn định giúp giảm áp lực vay.",
      "Ghi nhận thêm tiền lãi tiết kiệm để theo sát số dư thực tế.",
    ],
  },
  car: {
    warm: [
      "Mỗi khoản góp nhỏ đang đưa cả nhà gần hơn tới những chuyến đi trọn vẹn.",
      "Sắm xe chung không chỉ tiện đi lại mà còn thêm nhiều kỷ niệm đường dài.",
    ],
    practical: [
      "Quỹ mua xe: nhớ tính kèm chi phí lăn bánh và bảo dưỡng định kỳ.",
      "Giữ tỷ lệ trả trước tốt giúp tổng chi phí sở hữu nhẹ nhàng hơn.",
    ],
  },
  dream: {
    warm: [
      "Cùng nhau lên kế hoạch và thực hiện ước mơ luôn vui hơn đi một mình.",
      "Mỗi bước tiến nhỏ hôm nay sẽ thành kỷ niệm đẹp của cả nhà mai sau.",
    ],
    practical: [
      "Mục tiêu càng rõ ràng thì việc tách quỹ mỗi tháng càng dễ thực hiện.",
      "Giữ đều đặn quan trọng hơn góp dồn một lần rồi ngắt quãng.",
    ],
  },
};

const BUDGET_MESSAGES: Record<"SAFE" | "WARNING" | "OVER_BUDGET", ToneMessages> = {
  SAFE: {
    warm: [
      "Hôm nay bạn đang quản lý chi tiêu rất gọn gàng, cứ thoải mái giữ nhịp nhé.",
      "Ngân sách ngày còn rộng rãi — cuối ngày vẫn dư chút cho ước mơ là tuyệt nhất.",
    ],
    practical: [
      "Đang trong hạn mức an toàn. Ghi nhanh khoản chi giúp số liệu luôn chuẩn.",
      "Tiến độ chi tiêu ổn định so với phần còn lại của tháng.",
    ],
  },
  WARNING: {
    warm: [
      "Hôm nay hơi sát hạn mức một chút thôi — ưu tiên khoản thật cần là lại cân bằng ngay.",
      "Thử áp dụng quy tắc 24 giờ trước khi mua món chưa gấp để giữ nhẹ lòng nhé.",
    ],
    practical: [
      "Hạn mức ngày đang thu hẹp. Cân nhắc hoãn các khoản mua sắm không thiết yếu.",
      "Kiểm tra lại các khoản chi lớn trong tháng để chủ động cân đối.",
    ],
  },
  OVER_BUDGET: {
    warm: [
      "Tháng này có vài khoản phát sinh cũng không sao cả, mình cứ nhẹ nhàng điều chỉnh cho các ngày tới nhé.",
      "Không cần tự trách mình đâu — biết rõ con số ngay lúc này đã là bước chủ động tốt nhất rồi.",
    ],
    practical: [
      "Đã vượt ngân sách ngày hiện tại. Ưu tiên các khoản thiết yếu đến hết tháng.",
      "Cân đối lại chi tiêu biến đổi hoặc rà soát mức cố định tháng sau.",
    ],
  },
};

const SMALL_TIPS: ToneMessages = {
  warm: [
    "Mẹo nhỏ: nhận lương xong hãy tách tiền góp ước mơ trước rồi mới yên tâm chi tiêu.",
    "Mẹo nhỏ: với món chưa gấp, đợi 24 giờ — nếu vẫn thấy cần hãy mua để đỡ tiếc.",
    "Mẹo nhỏ: ghi nhanh khoản chi ngay lúc trả tiền giúp cuối tháng không phải nhớ lại.",
  ],
  practical: [
    "Trả cho mục tiêu trước khi chi tiêu biến đổi giúp giữ nhịp đều nhất.",
    "Quy tắc 24 giờ: tạm hoãn các món không thiết yếu để giảm chi ngẫu hứng.",
    "Ghi chú ngắn từng khoản chi giúp dễ nhìn lại khoản nào đang tốn nhất.",
  ],
};

function getReminderMessage(
  reminderDay: number,
  todayDay: number,
  tone: "warm" | "practical",
  goalName?: string
): MotivationResult | null {
  const safeDay = Math.max(1, Math.min(28, Math.floor(reminderDay)));
  const diff = safeDay - todayDay; // >0: sắp tới, 0: đúng ngày, <0: đã qua
  const label = goalName ? ` quỹ "${goalName}"` : " quỹ gia đình";

  if (diff >= 1 && diff <= 3) {
    return {
      icon: "calendar",
      category: "reminder",
      text:
        tone === "warm"
          ? `Còn ${diff} ngày nữa là tới lịch góp${label} (ngày ${safeDay}) — chuẩn bị nhẹ nhàng trước nhé.`
          : `Sắp tới ngày góp${label}: còn ${diff} ngày (ngày ${safeDay} hằng tháng).`,
    };
  }

  if (diff === 0) {
    return {
      icon: "calendar",
      category: "reminder",
      text:
        tone === "warm"
          ? `Hôm nay là ngày góp${label} (ngày ${safeDay}). Nếu tiện, cả nhà nhớ tách sớm cho nhẹ đầu nhé.`
          : `Hôm nay đến lịch góp${label} (ngày ${safeDay}).`,
    };
  }

  if (diff < 0) {
    return {
      icon: "calendar",
      category: "reminder",
      text:
        tone === "warm"
          ? `Đã qua ngày nhắc góp${label} (ngày ${safeDay}) — lúc nào thuận tiện bạn góp bổ sung sau cũng được nhé.`
          : `Quá lịch nhắc ngày ${safeDay} cho${label} trong tháng này.`,
    };
  }

  return null;
}

function getTimeMessage(
  now: Date,
  tone: "warm" | "practical"
): MotivationResult | null {
  const day = now.getDate();
  const hour = now.getHours();

  if (day >= 26) {
    return {
      icon: "sparkles",
      category: "time",
      text:
        tone === "warm"
          ? "Sắp khép lại tháng rồi — thử xuất thẻ ảnh tổng kết gửi nhóm Zalo cả nhà cùng vui nhé."
          : "Cuối tháng: gợi ý tạo thẻ ảnh tổng kết gửi nhóm gia đình.",
    };
  }

  if (day >= 1 && day <= 5) {
    return {
      icon: "lightbulb",
      category: "time",
      text:
        tone === "warm"
          ? "Đầu tháng mới rồi, tách sớm một phần cho ước mơ sẽ giúp cả tháng nhẹ nhàng hơn."
          : "Đầu tháng: ưu tiên tách khoản góp quỹ ngay khi nhận thu nhập.",
    };
  }

  if (hour >= 6 && hour <= 11) {
    return {
      icon: "sparkles",
      category: "time",
      text:
        tone === "warm"
          ? "Chào buổi sáng! Chúc bạn một ngày thật nhẹ nhàng và nhiều niềm vui nhỏ."
          : "Sáng mới gọn gàng: kiểm tra nhanh hạn mức chi tiêu trong ngày.",
    };
  }

  if (hour >= 19 && hour <= 23) {
    return {
      icon: "heart",
      category: "time",
      text:
        tone === "warm"
          ? "Tối yên bình nhé! Ghi nhanh vài khoản tiêu hôm nay rồi nghỉ ngơi thật ngon."
          : "Cuối ngày: rà nhanh khoản chi phát sinh trước khi nghỉ.",
    };
  }

  return null;
}

function getProgressBucket(percent: number): "start" | "early" | "mid" | "near" | "done" {
  if (percent >= 100) return "done";
  if (percent >= 80) return "near";
  if (percent >= 50) return "mid";
  if (percent >= 15) return "early";
  return "start";
}

export function getMotivationInsight(
  input: MotivationInput
): MotivationResult | null {
  if (input.tone === "off") {
    return null;
  }

  const tone = input.tone;
  const now = input.now ?? new Date();
  const offset = Math.max(0, Math.floor(input.variantOffset ?? 0));
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const seedKey = `${dateKey}:${input.context}:${input.seed ?? "default"}`;

  // 1. Ngữ cảnh CHI TIÊU CÁ NHÂN (/budget)
  if (input.context === "budget") {
    const candidates: MotivationResult[] = [];

    if (input.hasBudgetSetup && input.budgetStatus) {
      const list = BUDGET_MESSAGES[input.budgetStatus][tone];
      const text = pickFromList(list, seedKey, offset);
      candidates.push({
        icon: input.budgetStatus === "SAFE" ? "heart" : "lightbulb",
        category: "budget",
        text,
      });
    }

    for (const tip of SMALL_TIPS[tone]) {
      candidates.push({
        icon: "lightbulb",
        category: "tip",
        text: tip,
      });
    }

    return candidates[offset % candidates.length] ?? null;
  }

  // 2. Ngữ cảnh CHI TIẾT QUỸ (/goals/[id])
  if (input.context === "goal") {
    const pool: MotivationResult[] = [];

    if (
      input.reminderDay &&
      !input.hasContributedThisMonth
    ) {
      const rem = getReminderMessage(
        input.reminderDay,
        now.getDate(),
        tone,
        input.goalName
      );
      if (rem) {
        pool.push(rem);
      }
    }

    const percent = Math.max(0, Number(input.progressPercent ?? 0));
    const bucket = getProgressBucket(percent);
    const progressText = pickFromList(
      PROGRESS_MESSAGES[bucket][tone],
      `${seedKey}:progress`,
      offset
    );

    const remainingSuffix =
      bucket !== "done" &&
      typeof input.remainingAmount === "number" &&
      input.remainingAmount > 0 &&
      bucket === "near"
        ? ` (còn khoảng ${maskAmount(input.remainingAmount, input.hideAmounts)})`
        : "";

    pool.push({
      icon: bucket === "done" ? "sparkles" : "heart",
      category: "progress",
      text: `${progressText}${remainingSuffix}`,
    });

    const dreamKey =
      input.category && input.category in DREAM_MESSAGES
        ? input.category
        : "dream";
    pool.push({
      icon: "sparkles",
      category: "dream",
      text: pickFromList(
        DREAM_MESSAGES[dreamKey][tone],
        `${seedKey}:dream`,
        offset
      ),
    });

    pool.push({
      icon: "lightbulb",
      category: "tip",
      text: pickFromList(SMALL_TIPS[tone], `${seedKey}:tip`, offset),
    });

    return pool[offset % pool.length] ?? null;
  }

  // 3. Ngữ cảnh TỔNG QUAN (/dashboard)
  const dashboardPool: MotivationResult[] = [];

  if (input.reminderDay && !input.hasContributedThisMonth) {
    const rem = getReminderMessage(
      input.reminderDay,
      now.getDate(),
      tone,
      input.goalName
    );
    if (rem) {
      dashboardPool.push(rem);
    }
  }

  const timeMsg = getTimeMessage(now, tone);
  if (timeMsg) {
    dashboardPool.push(timeMsg);
  }

  for (const tip of SMALL_TIPS[tone]) {
    dashboardPool.push({
      icon: "lightbulb",
      category: "tip",
      text: tip,
    });
  }

  return dashboardPool[offset % dashboardPool.length] ?? null;
}
