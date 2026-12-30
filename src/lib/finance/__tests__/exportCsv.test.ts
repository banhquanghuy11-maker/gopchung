import { describe, expect, it } from "vitest";
import {
  buildExportFilename,
  buildLedgerCsv,
  escapeCsvCell,
  slugifyVietnamese,
} from "../../exportCsv";

describe("exportCsv helpers", () => {
  it("slugifyVietnamese bỏ dấu tiếng Việt và xử lý chữ đ/Đ", () => {
    expect(slugifyVietnamese("Xây nhà cho ba mẹ")).toBe("xay-nha-cho-ba-me");
    expect(slugifyVietnamese("Đi du lịch Đà Nẵng 2027!")).toBe(
      "di-du-lich-da-nang-2027"
    );
    expect(slugifyVietnamese("   ")).toBe("quy");
  });

  it("buildExportFilename tạo đúng định dạng tên file", () => {
    expect(buildExportFilename("Xây nhà cho ba mẹ", "2026-12-30")).toBe(
      "gopchung-xay-nha-cho-ba-me-2026-12-30.csv"
    );
  });

  it("escapeCsvCell bọc ngoặc kép và nhân đôi dấu ngoặc kép đúng chuẩn", () => {
    expect(escapeCsvCell("Bình thường")).toBe("Bình thường");
    expect(escapeCsvCell("Cơm trưa, nước")).toBe('"Cơm trưa, nước"');
    expect(escapeCsvCell('Ghi "rõ"\nnhiều dòng')).toBe(
      '"Ghi ""rõ""\nnhiều dòng"'
    );
    expect(escapeCsvCell(null)).toBe("");
    expect(escapeCsvCell(3500000)).toBe("3500000");
  });

  it("buildLedgerCsv có UTF-8 BOM, đúng cột và tính đúng dòng tổng đã xác nhận", () => {
    const csv = buildLedgerCsv(
      [
        {
          transaction_date: "2026-12-30",
          user_id: "u1",
          amount: 3_500_000,
          status: "VERIFIED",
          note: 'Chị cả góp "tháng 12", đầy đủ',
        },
        {
          transaction_date: "2026-12-28",
          user_id: "u2",
          amount: 1_000_000,
          status: "PENDING",
          note: "Chờ kiểm tra\nngân hàng",
        },
        {
          transaction_date: "2026-12-25",
          user_id: "u2",
          amount: 500_000,
          status: "REJECTED",
          note: "Gửi nhầm ảnh",
        },
      ],
      { u1: "Chị cả", u2: "Em út" }
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(
      "Ngày đóng góp,Thành viên,Số tiền (VNĐ),Trạng thái,Ghi chú"
    );
    expect(csv).toContain(
      '30/12/2026,Chị cả,3500000,Đã xác nhận,"Chị cả góp ""tháng 12"", đầy đủ"'
    );
    expect(csv).toContain(
      '28/12/2026,Em út,1000000,Chờ xác nhận,"Chờ kiểm tra\nngân hàng"'
    );
    expect(csv).toContain("25/12/2026,Em út,500000,Từ chối,Gửi nhầm ảnh");
    expect(csv.endsWith("Tổng cộng đã xác nhận,,3500000,Đã xác nhận,")).toBe(
      true
    );
  });
});
