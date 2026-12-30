export interface VietnamBank {
  bin: string;
  name: string;
  shortName: string;
}

export const VIETNAM_BANKS: VietnamBank[] = [
  { bin: "970436", name: "Vietcombank", shortName: "VCB" },
  { bin: "970422", name: "MB Bank", shortName: "MB" },
  { bin: "970407", name: "Techcombank", shortName: "TCB" },
  { bin: "970418", name: "BIDV", shortName: "BIDV" },
  { bin: "970415", name: "VietinBank", shortName: "CTG" },
  { bin: "970416", name: "ACB", shortName: "ACB" },
  { bin: "970432", name: "VPBank", shortName: "VPB" },
  { bin: "970423", name: "TPBank", shortName: "TPB" },
  { bin: "970403", name: "Sacombank", shortName: "STB" },
  { bin: "970405", name: "Agribank", shortName: "AGR" },
  { bin: "970441", name: "VIB", shortName: "VIB" },
  { bin: "970437", name: "HDBank", shortName: "HDB" },
  { bin: "970443", name: "SHB", shortName: "SHB" },
  { bin: "970448", name: "OCB", shortName: "OCB" },
  { bin: "970426", name: "MSB", shortName: "MSB" },
  { bin: "963388", name: "Timo", shortName: "Timo" },
  { bin: "546034", name: "Cake by VPBank", shortName: "Cake" },
];

export function findBankByBin(bin: string | null | undefined): VietnamBank | null {
  if (!bin) {
    return null;
  }
  return VIETNAM_BANKS.find((bank) => bank.bin === bin.trim()) ?? null;
}

/**
 * Chuẩn hóa số tài khoản: loại bỏ khoảng trắng và ký tự thừa.
 */
export function normalizeAccountNo(raw: string): string {
  return raw.replace(/\s+/g, "").replace(/[^a-zA-Z0-9]/g, "");
}

/**
 * Chuyển chuỗi tiếng Việt sang chữ in hoa không dấu gọn sạch để app ngân hàng nào cũng đọc được.
 */
export function toTransferAscii(input: string, maxLength = 50): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength)
    .trim();
}

/**
 * Tạo nội dung chuyển khoản tự động ngắn gọn, không dấu.
 * VD: "CONEST QUANG HUY GOP QUY"
 */
export function buildTransferContent(memberName: string): string {
  const cleanName = toTransferAscii(memberName, 26);
  if (!cleanName) {
    return "CONEST GOP QUY";
  }
  return toTransferAscii(`CONEST ${cleanName} GOP QUY`, 50);
}

/**
 * Dựng URL ảnh VietQR miễn phí (img.vietqr.io compact2).
 */
export function buildVietQrUrl(params: {
  bankBin: string;
  accountNo: string;
  accountName: string;
  amount: number;
  addInfo: string;
}): string {
  const safeBin = params.bankBin.trim();
  const safeAccountNo = normalizeAccountNo(params.accountNo);
  const safeAmount = Math.max(0, Math.round(params.amount));
  const safeAccountName = toTransferAscii(params.accountName, 50);
  const safeInfo = toTransferAscii(params.addInfo, 50);

  return `https://img.vietqr.io/image/${safeBin}-${safeAccountNo}-compact2.png?amount=${safeAmount}&addInfo=${encodeURIComponent(safeInfo)}&accountName=${encodeURIComponent(safeAccountName)}`;
}
