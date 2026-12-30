import {
  computeProgressPercent,
  resolveEntryType,
} from "@/lib/finance/goalHelpers";
import { formatVND } from "@/lib/format";
import type { GoalMilestoneRow, LedgerEntryRow } from "@/types/database";

export interface MonthlyContributorSummary {
  userId: string;
  name: string;
  amount: number;
}

export interface MonthlySummaryData {
  goalName: string;
  goalCategoryLabel: string;
  coverImage: string;
  monthYear: string; // YYYY-MM
  monthLabel: string; // Tháng 12/2026
  currentBalance: number;
  targetAmount: number;
  progressPercent: number;
  monthContribution: number;
  monthInterest: number;
  monthExpense: number;
  monthNetAdded: number; // CONTRIBUTION + INTEREST
  nextMilestone: {
    title: string;
    targetAmount: number;
    remaining: number;
  } | null;
  contributors: MonthlyContributorSummary[];
}

export function formatMonthYearVN(monthYear: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthYear);
  if (!match) {
    return monthYear;
  }
  return `Tháng ${match[2]}/${match[1]}`;
}

/**
 * Tổng hợp dữ liệu báo cáo tháng cho thẻ ảnh 1080×1350.
 * Pure function — dùng được cả trong Vitest lẫn trình duyệt.
 */
export function computeMonthlySummaryData(params: {
  goalName: string;
  goalCategoryLabel: string;
  coverImage: string;
  monthYear: string;
  currentBalance: number;
  targetAmount: number;
  entries: Array<
    Pick<
      LedgerEntryRow,
      "user_id" | "amount" | "status" | "transaction_date"
    > &
      Partial<Pick<LedgerEntryRow, "entry_type" | "type">>
  >;
  memberNames: Record<string, string>;
  milestones: Array<Pick<GoalMilestoneRow, "title" | "target_amount">>;
}): MonthlySummaryData {
  const {
    goalName,
    goalCategoryLabel,
    coverImage,
    monthYear,
    currentBalance,
    targetAmount,
    entries,
    memberNames,
    milestones,
  } = params;

  let monthContribution = 0;
  let monthInterest = 0;
  let monthExpense = 0;
  const byMember = new Map<string, number>();

  for (const entry of entries) {
    if (entry.status !== "VERIFIED") {
      continue;
    }
    const entryMonth = String(entry.transaction_date).slice(0, 7);
    if (entryMonth !== monthYear) {
      continue;
    }

    const kind = resolveEntryType(entry);
    const rawAmount = Math.round(Number(entry.amount) || 0);

    if (kind === "INTEREST") {
      monthInterest += Math.abs(rawAmount);
    } else if (kind === "EXPENSE") {
      monthExpense += Math.abs(rawAmount);
    } else {
      monthContribution += rawAmount;
      if (rawAmount > 0) {
        byMember.set(
          entry.user_id,
          (byMember.get(entry.user_id) ?? 0) + rawAmount
        );
      }
    }
  }

  const contributors: MonthlyContributorSummary[] = Array.from(
    byMember.entries()
  )
    .map(([userId, amount]) => ({
      userId,
      name: memberNames[userId] ?? "Thành viên",
      amount,
    }))
    .sort((a, b) => b.amount - a.amount);

  const sortedMilestones = [...milestones]
    .map((m) => ({
      title: m.title,
      targetAmount: Math.round(Number(m.target_amount) || 0),
    }))
    .sort((a, b) => a.targetAmount - b.targetAmount);

  const next = sortedMilestones.find((m) => currentBalance < m.targetAmount);

  return {
    goalName,
    goalCategoryLabel,
    coverImage,
    monthYear,
    monthLabel: formatMonthYearVN(monthYear),
    currentBalance: Math.round(currentBalance),
    targetAmount: Math.round(targetAmount),
    progressPercent: computeProgressPercent(currentBalance, targetAmount),
    monthContribution,
    monthInterest,
    monthExpense,
    monthNetAdded: monthContribution + monthInterest,
    nextMilestone: next
      ? {
          title: next.title,
          targetAmount: next.targetAmount,
          remaining: Math.max(0, next.targetAmount - Math.round(currentBalance)),
        }
      : null,
    contributors,
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = word;
      if (lines.length === maxLines - 1) {
        break;
      }
    }
  }
  if (current) {
    lines.push(current);
  }

  // Nếu còn dư chữ, thêm dấu … ở dòng cuối
  const consumed = lines.join(" ");
  if (
    lines.length === maxLines &&
    consumed.length < text.trim().length
  ) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[maxLines - 1] = `${last}…`;
  }

  return lines.slice(0, maxLines);
}

function loadCoverImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || typeof Image === "undefined") {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;

    const finish = (value: HTMLImageElement | null) => {
      if (settled) {
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), 5000);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function drawCoverImageCropped(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgRatio = img.width / Math.max(1, img.height);
  const dstRatio = dw / Math.max(1, dh);
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1).trimEnd();
  }
  return `${out}…`;
}

export type SummaryCardTheme = "cream" | "forest";

export interface SummaryCardRenderOptions {
  theme?: SummaryCardTheme;
}

/**
 * Dựng thẻ ảnh tổng kết tháng 1080×1350 (tỷ lệ 4:5) theo chuẩn Warm Editorial
 * bằng HTML5 Canvas 2D thuần (không dùng html2canvas).
 */
export async function renderSummaryCardBlob(
  data: MonthlySummaryData,
  options?: SummaryCardRenderOptions
): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Trình duyệt không hỗ trợ tạo ảnh Canvas 2D.");
  }

  // Đợi font web sẵn sàng trước khi vẽ text (an toàn cho SSR/test & mobile)
  try {
    if (typeof document !== "undefined" && document.fonts) {
      if (typeof document.fonts.load === "function") {
        await Promise.allSettled([
          document.fonts.load('600 54px "Fraunces"'),
          document.fonts.load('600 26px "Be Vietnam Pro"'),
        ]);
      }
      if (document.fonts.ready) {
        await document.fonts.ready;
      }
    }
  } catch {
    // Dùng fallback font chuẩn bên dưới
  }

  const displayFont = `"Fraunces", Georgia, serif`;
  const sansFont = `"Be Vietnam Pro", system-ui, sans-serif`;

  const isForest = options?.theme === "forest";
  const palette = isForest
    ? {
        bg: "#134E3A",
        surface: "rgba(250, 248, 244, 0.06)",
        surfaceBorder: "rgba(212, 169, 98, 0.28)",
        gold: "#D4A962",
        goldSoft: "rgba(212, 169, 98, 0.42)",
        ink: "#FAF8F4",
        inkMuted: "rgba(250, 248, 244, 0.72)",
        balance: "#FAF8F4",
        accentNumber: "#D4A962",
        barTrack: "rgba(250, 248, 244, 0.16)",
        barFill: "#D4A962",
        divider: "rgba(250, 248, 244, 0.16)",
        positive: "#D4A962",
      }
    : {
        bg: "#FAF8F4",
        surface: "#FFFFFF",
        surfaceBorder: "#EAE5DC",
        gold: "#B88A44",
        goldSoft: "rgba(184, 138, 68, 0.45)",
        ink: "#161614",
        inkMuted: "#5E5B54",
        balance: "#134E3A",
        accentNumber: "#134E3A",
        barTrack: "#EAE5DC",
        barFill: "#134E3A",
        divider: "#EAE5DC",
        positive: "#134E3A",
      };

  // 1. Nền Warm Editorial (#FAF8F4 hoặc #134E3A)
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  if (isForest) {
    const sheen = ctx.createRadialGradient(W * 0.88, 120, 40, W * 0.88, 120, 620);
    sheen.addColorStop(0, "rgba(212, 169, 98, 0.18)");
    sheen.addColorStop(1, "rgba(212, 169, 98, 0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
  }

  // 2. Viền kép mảnh màu vàng đồng (#B88A44 / #D4A962)
  drawRoundedRect(ctx, 26, 26, W - 52, H - 52, 24);
  ctx.strokeStyle = palette.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, 38, 38, W - 76, H - 76, 18);
  ctx.strokeStyle = palette.goldSoft;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // 3. Đầu trang biên tập: CoNest. + kỳ báo cáo
  const padX = 72;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = palette.ink;
  ctx.font = `600 38px ${displayFont}`;
  ctx.fillText("CoNest", padX, 92);
  const brandW = ctx.measureText("CoNest").width;
  ctx.fillStyle = palette.gold;
  ctx.beginPath();
  ctx.arc(padX + brandW + 9, 100, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "right";
  ctx.font = `600 20px ${sansFont}`;
  ctx.fillStyle = palette.gold;
  ctx.fillText(
    `TỔNG KẾT · ${data.monthLabel.toUpperCase()}`,
    W - padX,
    92
  );

  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, 130);
  ctx.lineTo(W - padX, 130);
  ctx.stroke();

  // 4. Ảnh bìa ước mơ bo góc tinh tế
  const coverX = padX;
  const coverY = 156;
  const coverW = W - padX * 2;
  const coverH = 304;
  const coverImg = await loadCoverImage(data.coverImage);

  ctx.save();
  drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 22);
  ctx.clip();

  if (coverImg) {
    drawCoverImageCropped(ctx, coverImg, coverX, coverY, coverW, coverH);
  } else {
    const bgGrad = ctx.createLinearGradient(
      coverX,
      coverY,
      coverX + coverW,
      coverY + coverH
    );
    bgGrad.addColorStop(0, "#134E3A");
    bgGrad.addColorStop(0.65, "#1B4332");
    bgGrad.addColorStop(1, "#3A3124");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(coverX, coverY, coverW, coverH);
  }

  // Lớp phủ gradient tối mỏng ở chân ảnh
  const scrim = ctx.createLinearGradient(
    0,
    coverY + coverH - 220,
    0,
    coverY + coverH
  );
  scrim.addColorStop(0, "rgba(17, 17, 16, 0)");
  scrim.addColorStop(0.55, "rgba(17, 17, 16, 0.52)");
  scrim.addColorStop(1, "rgba(17, 17, 16, 0.88)");
  ctx.fillStyle = scrim;
  ctx.fillRect(coverX, coverY + coverH - 220, coverW, 220);
  ctx.restore();

  drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 22);
  ctx.strokeStyle = palette.goldSoft;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Danh mục & tên quỹ bằng Fraunces serif thanh lịch trên chân ảnh
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 18px ${sansFont}`;
  ctx.fillStyle = "#D4A962";
  ctx.fillText(
    data.goalCategoryLabel.toUpperCase(),
    coverX + 34,
    coverY + coverH - 116
  );

  ctx.font = `600 46px ${displayFont}`;
  ctx.fillStyle = "#FAF8F4";
  const titleLines = wrapTextLines(ctx, data.goalName, coverW - 68, 2);
  if (titleLines.length === 1) {
    ctx.fillText(titleLines[0], coverX + 34, coverY + coverH - 42);
  } else {
    ctx.fillText(titleLines[0], coverX + 34, coverY + coverH - 72);
    ctx.fillText(titleLines[1], coverX + 34, coverY + coverH - 22);
  }

  // 5. Khối bảng cân đối số dư trung tâm
  const cardX = padX;
  const cardY = 486;
  const cardW = W - padX * 2;
  const cardH = 342;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fillStyle = palette.surface;
  ctx.fill();
  ctx.strokeStyle = palette.surfaceBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = cardX + 40;
  const innerW = cardW - 80;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 19px ${sansFont}`;
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText("TỔNG QUỸ HIỆN CÓ", innerX, cardY + 52);

  const balanceStr = formatVND(data.currentBalance);
  let balanceFontSize = 68;
  ctx.font = `600 ${balanceFontSize}px ${displayFont}`;
  while (
    balanceFontSize > 42 &&
    ctx.measureText(balanceStr).width > innerW
  ) {
    balanceFontSize -= 4;
    ctx.font = `600 ${balanceFontSize}px ${displayFont}`;
  }
  ctx.fillStyle = palette.balance;
  ctx.fillText(balanceStr, innerX, cardY + 128);

  // Dòng mục tiêu & % hoàn thành
  const pctLabel = `${data.progressPercent.toLocaleString("vi-VN")}%`;
  ctx.font = `500 23px ${sansFont}`;
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText(
    `Mục tiêu: ${formatVND(data.targetAmount)}`,
    innerX,
    cardY + 172
  );

  ctx.textAlign = "right";
  ctx.font = `600 30px ${displayFont}`;
  ctx.fillStyle = palette.gold;
  ctx.fillText(pctLabel, innerX + innerW, cardY + 172);

  // Thanh tiến độ mảnh chuẩn biên tập
  const barY = cardY + 190;
  const barH = 12;
  drawRoundedRect(ctx, innerX, barY, innerW, barH, 6);
  ctx.fillStyle = palette.barTrack;
  ctx.fill();

  const fillRatio = Math.max(0, Math.min(1, data.progressPercent / 100));
  if (fillRatio > 0) {
    const fillW = Math.max(12, innerW * fillRatio);
    drawRoundedRect(ctx, innerX, barY, Math.min(innerW, fillW), barH, 6);
    ctx.fillStyle = palette.barFill;
    ctx.fill();
  }

  // Đường kẻ mảnh tách 2 cột KPI bên dưới
  const kpiTop = cardY + 224;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, kpiTop);
  ctx.lineTo(innerX + innerW, kpiTop);
  ctx.stroke();

  const midX = innerX + innerW / 2;
  ctx.beginPath();
  ctx.moveTo(midX, kpiTop + 14);
  ctx.lineTo(midX, cardY + cardH - 22);
  ctx.stroke();

  // KPI trái: Tăng thêm trong tháng
  ctx.textAlign = "left";
  ctx.font = `600 18px ${sansFont}`;
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText(
    `TĂNG THÊM ${data.monthLabel.toUpperCase()}`,
    innerX,
    kpiTop + 36
  );

  const addedText = `+${formatVND(data.monthNetAdded)}`;
  let addedSize = 34;
  ctx.font = `600 ${addedSize}px ${displayFont}`;
  while (
    addedSize > 24 &&
    ctx.measureText(addedText).width > innerW / 2 - 28
  ) {
    addedSize -= 2;
    ctx.font = `600 ${addedSize}px ${displayFont}`;
  }
  ctx.fillStyle = palette.accentNumber;
  ctx.fillText(addedText, innerX, kpiTop + 80);

  if (data.monthInterest > 0) {
    ctx.font = `500 18px ${sansFont}`;
    ctx.fillStyle = palette.gold;
    ctx.fillText(
      `Gồm ${formatVND(data.monthInterest)} tiền lãi`,
      innerX,
      kpiTop + 106
    );
  }

  // KPI phải: Cột mốc kế tiếp
  const rightX = midX + 28;
  const rightMaxW = innerW / 2 - 28;
  ctx.font = `600 18px ${sansFont}`;
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText(
    data.nextMilestone ? "CỘT MỐC KẾ TIẾP" : "TRẠNG THÁI QUỸ",
    rightX,
    kpiTop + 36
  );

  if (data.nextMilestone) {
    ctx.font = `600 30px ${displayFont}`;
    ctx.fillStyle = palette.ink;
    ctx.fillText(
      truncateText(ctx, data.nextMilestone.title, rightMaxW),
      rightX,
      kpiTop + 78
    );
    ctx.font = `500 19px ${sansFont}`;
    ctx.fillStyle = palette.gold;
    ctx.fillText(
      `Còn thiếu ${formatVND(data.nextMilestone.remaining)}`,
      rightX,
      kpiTop + 106
    );
  } else {
    ctx.font = `600 30px ${displayFont}`;
    ctx.fillStyle = palette.ink;
    ctx.fillText(
      data.progressPercent >= 100 ? "Đã về đích" : "Đang tích lũy",
      rightX,
      kpiTop + 78
    );
    ctx.font = `500 19px ${sansFont}`;
    ctx.fillStyle = palette.gold;
    ctx.fillText(
      data.progressPercent >= 100
        ? "Chúc mừng cả nhà!"
        : "Cùng giữ nhịp đều đặn",
      rightX,
      kpiTop + 106
    );
  }

  // 6. Danh sách đóng góp kiểu sao kê thẳng cột
  const listX = padX;
  const listY = 876;
  const listW = W - padX * 2;

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 30px ${displayFont}`;
  ctx.fillStyle = palette.ink;
  ctx.fillText(`Đóng góp trong ${data.monthLabel}`, listX, listY);

  if (data.contributors.length === 0) {
    drawRoundedRect(ctx, listX, listY + 24, listW, 116, 18);
    ctx.fillStyle = palette.surface;
    ctx.fill();
    ctx.strokeStyle = palette.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `500 22px ${sansFont}`;
    ctx.fillStyle = palette.inkMuted;
    ctx.fillText(
      "Chưa có khoản đóng góp được xác nhận trong tháng này.",
      W / 2,
      listY + 82
    );
  } else {
    const visible = data.contributors.slice(0, 4);
    const rowH = 66;
    const startY = listY + 24;

    // Đường kẻ đầu danh sách
    ctx.strokeStyle = palette.divider;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(listX, startY);
    ctx.lineTo(listX + listW, startY);
    ctx.stroke();

    visible.forEach((c, idx) => {
      const ry = startY + idx * rowH;
      const centerY = ry + rowH / 2;

      // Dấu chấm vàng đồng tinh tế
      ctx.fillStyle = palette.gold;
      ctx.beginPath();
      ctx.arc(listX + 10, centerY, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `500 24px ${sansFont}`;
      ctx.fillStyle = palette.ink;
      ctx.fillText(
        truncateText(ctx, c.name, listW - 320),
        listX + 32,
        centerY
      );

      ctx.textAlign = "right";
      ctx.font = `600 25px ${sansFont}`;
      ctx.fillStyle = palette.positive;
      ctx.fillText(`+${formatVND(c.amount)}`, listX + listW, centerY);

      // Đường kẻ mảnh dưới mỗi hàng
      ctx.strokeStyle = palette.divider;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(listX, ry + rowH);
      ctx.lineTo(listX + listW, ry + rowH);
      ctx.stroke();
    });

    if (data.contributors.length > visible.length) {
      const moreCount = data.contributors.length - visible.length;
      const moreY = startY + visible.length * rowH + 34;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.font = `500 20px ${sansFont}`;
      ctx.fillStyle = palette.inkMuted;
      ctx.fillText(
        `và ${moreCount} thành viên khác đã đóng góp trong tháng`,
        W / 2,
        moreY
      );
    }
  }

  // 7. Chân ảnh kèm chữ ký tác giả
  ctx.strokeStyle = palette.goldSoft;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, H - 108);
  ctx.lineTo(W - padX, H - 108);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `500 22px ${sansFont}`;
  ctx.fillStyle = palette.inkMuted;
  ctx.fillText(
    "Minh bạch cùng CoNest · Tạo bởi Bành Quang Huy",
    W / 2,
    H - 72
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Không xuất được ảnh PNG từ Canvas."));
          return;
        }
        resolve(blob);
      },
      "image/png",
      1
    );
  });
}
