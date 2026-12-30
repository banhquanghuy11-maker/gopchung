import { describe, expect, it } from "vitest";
import {
  VIETNAM_BANKS,
  buildTransferContent,
  buildVietQrUrl,
  findBankByBin,
  normalizeAccountNo,
  toTransferAscii,
} from "../../banks";

describe("banks & VietQR helpers", () => {
  it("chứa đủ 17 ngân hàng phổ biến kèm mã BIN chính xác", () => {
    expect(VIETNAM_BANKS.length).toBe(17);
    expect(findBankByBin("970436")?.name).toBe("Vietcombank");
    expect(findBankByBin("970422")?.name).toBe("MB Bank");
    expect(findBankByBin("970407")?.name).toBe("Techcombank");
    expect(findBankByBin("963388")?.name).toBe("Timo");
    expect(findBankByBin("546034")?.name).toBe("Cake by VPBank");
    expect(findBankByBin("000000")).toBeNull();
  });

  it("chuẩn hóa số tài khoản và nội dung chuyển khoản không dấu", () => {
    expect(normalizeAccountNo("0123 456 789")).toBe("0123456789");
    expect(toTransferAscii("Nguyễn Quang Huy — Đóng quỹ")).toBe(
      "NGUYEN QUANG HUY DONG QUY"
    );
    expect(buildTransferContent("Quang Huy")).toBe("CONEST QUANG HUY GOP QUY");
    expect(buildTransferContent("Đỗ Thị Minh")).toBe(
      "CONEST DO THI MINH GOP QUY"
    );
    expect(buildTransferContent("   ")).toBe("CONEST GOP QUY");
  });

  it("dựng đúng URL VietQR compact2", () => {
    const url = buildVietQrUrl({
      bankBin: "970422",
      accountNo: "0987 654 321",
      accountName: "Nguyễn Văn A",
      amount: 3_500_000,
      addInfo: "CONEST QUANG HUY GOP QUY",
    });

    expect(url).toBe(
      "https://img.vietqr.io/image/970422-0987654321-compact2.png?amount=3500000&addInfo=CONEST%20QUANG%20HUY%20GOP%20QUY&accountName=NGUYEN%20VAN%20A"
    );
  });
});
