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

/**
 * Dựng thẻ ảnh tổng kết tháng 1080×1350 (tỷ lệ 4:5) bằng HTML5 Canvas 2D thuần.
 * Tuyệt đối không dùng html2canvas để tránh lỗi oklch của Tailwind v4.
 */
export async function renderSummaryCardBlob(
  data: MonthlySummaryData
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

  // Đợi font hệ thống/Google font sẵn sàng nếu có
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Dùng fallback sans-serif
    }
  }

  const fontStack = `"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;

  // 1. Nền tổng thể
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, W, H);

  // 2. Nửa trên: Ảnh bìa ước mơ hoặc gradient xanh ngọc - vàng ấm
  const coverH = 460;
  const coverImg = await loadCoverImage(data.coverImage);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, coverH);
  ctx.clip();

  if (coverImg) {
    drawCoverImageCropped(ctx, coverImg, 0, 0, W, coverH);
  } else {
    const bgGrad = ctx.createLinearGradient(0, 0, W, coverH);
    bgGrad.addColorStop(0, "#064e3b");
    bgGrad.addColorStop(0.55, "#0d9488");
    bgGrad.addColorStop(1, "#d97706");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, coverH);

    // Điểm nhấn ánh sáng mềm
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    ctx.beginPath();
    ctx.arc(W * 0.85, coverH * 0.2, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(W * 0.12, coverH * 0.85, 160, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lớp phủ gradient tối mềm để chữ trắng luôn cực kỳ sắc nét
  const scrimTop = ctx.createLinearGradient(0, 0, 0, 150);
  scrimTop.addColorStop(0, "rgba(2, 6, 23, 0.55)");
  scrimTop.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = scrimTop;
  ctx.fillRect(0, 0, W, 150);

  const scrimBottom = ctx.createLinearGradient(0, coverH - 290, 0, coverH);
  scrimBottom.addColorStop(0, "rgba(2, 6, 23, 0)");
  scrimBottom.addColorStop(0.5, "rgba(2, 6, 23, 0.55)");
  scrimBottom.addColorStop(1, "rgba(2, 6, 23, 0.90)");
  ctx.fillStyle = scrimBottom;
  ctx.fillRect(0, coverH - 290, W, 290);
  ctx.restore();

  // Huy hiệu CoNest góc trên trái
  drawRoundedRect(ctx, 52, 46, 210, 62, 31);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fill();

  // Logo mark xanh ngọc
  drawRoundedRect(ctx, 64, 56, 42, 42, 12);
  ctx.fillStyle = "#047857";
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(73, 86);
  ctx.lineTo(81, 77);
  ctx.lineTo(87, 83);
  ctx.lineTo(97, 70);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = `700 30px ${fontStack}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText("CoNest", 120, 78);

  // Nhãn tháng báo cáo góc trên phải
  const monthBadgeText = `Tổng kết ${data.monthLabel}`;
  ctx.font = `700 24px ${fontStack}`;
  const badgeW = Math.min(440, ctx.measureText(monthBadgeText).width + 54);
  drawRoundedRect(ctx, W - 52 - badgeW, 50, badgeW, 54, 27);
  ctx.fillStyle = "rgba(251, 191, 36, 0.95)";
  ctx.fill();
  ctx.fillStyle = "#451a03";
  ctx.textAlign = "center";
  ctx.fillText(monthBadgeText, W - 52 - badgeW / 2, 78);

  // Tên quỹ & danh mục ở đáy ảnh bìa
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `600 24px ${fontStack}`;
  ctx.fillStyle = "rgba(167, 243, 208, 0.95)";
  ctx.fillText(data.goalCategoryLabel.toUpperCase(), 56, coverH - 138);

  ctx.font = `700 54px ${fontStack}`;
  ctx.fillStyle = "#ffffff";
  const titleLines = wrapTextLines(ctx, data.goalName, W - 112, 2);
  if (titleLines.length === 1) {
    ctx.fillText(titleLines[0], 56, coverH - 58);
  } else {
    ctx.fillText(titleLines[0], 56, coverH - 90);
    ctx.fillText(titleLines[1], 56, coverH - 30);
  }

  // 3. Khung trắng phần giữa (chồng nhẹ bo góc lên mép ảnh)
  const bodyX = 48;
  const bodyY = coverH - 16;
  const bodyW = W - 96;
  const bodyH = 430;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 8;
  drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 34);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 34);
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Tổng quỹ hiện có
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 22px ${fontStack}`;
  ctx.fillStyle = "#64748b";
  ctx.fillText("TỔNG QUỸ HIỆN CÓ", bodyX + 46, bodyY + 58);

  const balanceStr = formatVND(data.currentBalance);
  let balanceFontSize = 72;
  ctx.font = `700 ${balanceFontSize}px ${fontStack}`;
  while (
    balanceFontSize > 44 &&
    ctx.measureText(balanceStr).width > bodyW - 92
  ) {
    balanceFontSize -= 4;
    ctx.font = `700 ${balanceFontSize}px ${fontStack}`;
  }
  ctx.fillStyle = "#065f46";
  ctx.fillText(balanceStr, bodyX + 46, bodyY + 136);

  // Dòng mục tiêu & %
  const pctLabel = `${data.progressPercent.toLocaleString("vi-VN")}%`;
  ctx.font = `500 26px ${fontStack}`;
  ctx.fillStyle = "#475569";
  ctx.fillText(
    `Mục tiêu: ${formatVND(data.targetAmount)}`,
    bodyX + 46,
    bodyY + 186
  );

  ctx.textAlign = "right";
  ctx.font = `700 32px ${fontStack}`;
  ctx.fillStyle = "#047857";
  ctx.fillText(pctLabel, bodyX + bodyW - 46, bodyY + 186);

  // Thanh tiến độ bo tròn
  const barX = bodyX + 46;
  const barY = bodyY + 206;
  const barW = bodyW - 92;
  const barH = 30;
  drawRoundedRect(ctx, barX, barY, barW, barH, 15);
  ctx.fillStyle = "#e2e8f0";
  ctx.fill();

  const fillRatio = Math.max(0, Math.min(1, data.progressPercent / 100));
  if (fillRatio > 0) {
    const fillW = Math.max(30, barW * fillRatio);
    const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
    barGrad.addColorStop(0, "#059669");
    barGrad.addColorStop(1, "#14b8a6");
    drawRoundedRect(ctx, barX, barY, Math.min(barW, fillW), barH, 15);
    ctx.fillStyle = barGrad;
    ctx.fill();
  }

  // Hai ô chỉ số gọn bên dưới thanh tiến độ
  const statGap = 24;
  const statW = (bodyW - 92 - statGap) / 2;
  const statY = bodyY + 264;
  const statH = 140;

  // Ô 1: Tăng thêm trong tháng
  drawRoundedRect(ctx, barX, statY, statW, statH, 24);
  ctx.fillStyle = "#ecfdf5";
  ctx.fill();
  ctx.strokeStyle = "#a7f3d0";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillStyle = "#047857";
  ctx.fillText(`Tăng thêm ${data.monthLabel}`, barX + 26, statY + 46);

  const addedText = `+${formatVND(data.monthNetAdded)}`;
  let addedSize = 38;
  ctx.font = `700 ${addedSize}px ${fontStack}`;
  while (addedSize > 26 && ctx.measureText(addedText).width > statW - 52) {
    addedSize -= 2;
    ctx.font = `700 ${addedSize}px ${fontStack}`;
  }
  ctx.fillStyle = "#064e3b";
  ctx.fillText(addedText, barX + 26, statY + 100);

  if (data.monthInterest > 0) {
    ctx.font = `500 18px ${fontStack}`;
    ctx.fillStyle = "#0f766e";
    ctx.fillText(
      `Gồm ${formatVND(data.monthInterest)} tiền lãi`,
      barX + 26,
      statY + 126
    );
  }

  // Ô 2: Cột mốc kế tiếp
  const stat2X = barX + statW + statGap;
  drawRoundedRect(ctx, stat2X, statY, statW, statH, 24);
  ctx.fillStyle = data.nextMilestone ? "#fffbeb" : "#eff6ff";
  ctx.fill();
  ctx.strokeStyle = data.nextMilestone ? "#fde68a" : "#bfdbfe";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `600 22px ${fontStack}`;
  ctx.fillStyle = data.nextMilestone ? "#b45309" : "#1d4ed8";
  ctx.fillText(
    data.nextMilestone ? "Cột mốc kế tiếp" : "Trạng thái quỹ",
    stat2X + 26,
    statY + 46
  );

  if (data.nextMilestone) {
    ctx.font = `700 30px ${fontStack}`;
    ctx.fillStyle = "#78350f";
    ctx.fillText(
      truncateText(ctx, data.nextMilestone.title, statW - 52),
      stat2X + 26,
      statY + 90
    );
    ctx.font = `600 20px ${fontStack}`;
    ctx.fillStyle = "#92400e";
    ctx.fillText(
      `Còn thiếu ${formatVND(data.nextMilestone.remaining)}`,
      stat2X + 26,
      statY + 124
    );
  } else {
    ctx.font = `700 30px ${fontStack}`;
    ctx.fillStyle = "#1e3a8a";
    ctx.fillText(
      data.progressPercent >= 100 ? "Đã về đích!" : "Đang tích lũy",
      stat2X + 26,
      statY + 94
    );
    ctx.font = `500 20px ${fontStack}`;
    ctx.fillStyle = "#1d4ed8";
    ctx.fillText(
      data.progressPercent >= 100
        ? "Chúc mừng cả nhà!"
        : "Cùng giữ nhịp đều nhé",
      stat2X + 26,
      statY + 124
    );
  }

  // 4. Phần dưới: Danh sách thành viên đã đóng góp trong tháng
  const listX = 56;
  const listY = bodyY + bodyH + 48;
  const listW = W - 112;

  ctx.textAlign = "left";
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillStyle = "#0f172a";
  ctx.fillText(`Đóng góp trong ${data.monthLabel}`, listX, listY);

  if (data.contributors.length === 0) {
    drawRoundedRect(ctx, listX, listY + 22, listW, 132, 24);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `500 24px ${fontStack}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText(
      "Chưa có khoản đóng góp được xác nhận trong tháng này.",
      W / 2,
      listY + 96
    );
  } else {
    const visible = data.contributors.slice(0, 4);
    const rowH = 56;
    const rowGap = 10;

    visible.forEach((c, idx) => {
      const ry = listY + 22 + idx * (rowH + rowGap);
      drawRoundedRect(ctx, listX, ry, listW, rowH, 18);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Dấu chấm thứ tự
      ctx.fillStyle = "#10b981";
      ctx.beginPath();
      ctx.arc(listX + 28, ry + rowH / 2, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `600 24px ${fontStack}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText(truncateText(ctx, c.name, listW - 320), listX + 52, ry + rowH / 2 + 1);

      ctx.textAlign = "right";
      ctx.font = `700 25px ${fontStack}`;
      ctx.fillStyle = "#047857";
      ctx.fillText(`+${formatVND(c.amount)}`, listX + listW - 26, ry + rowH / 2 + 1);
    });

    if (data.contributors.length > visible.length) {
      const moreCount = data.contributors.length - visible.length;
      const moreY = listY + 22 + visible.length * (rowH + rowGap) + 22;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.font = `500 21px ${fontStack}`;
      ctx.fillStyle = "#64748b";
      ctx.fillText(
        `và ${moreCount} thành viên khác đã đóng góp trong tháng`,
        W / 2,
        moreY
      );
    }
  }

  // 5. Chân trang tinh tế
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, H - 82);
  ctx.lineTo(W - 56, H - 82);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 23px ${fontStack}`;
  ctx.fillStyle = "#64748b";
  ctx.fillText(
    "Minh bạch cùng CoNest — Cùng nhau vun đắp tổ ấm",
    W / 2,
    H - 42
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
