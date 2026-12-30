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
      "conest-xay-nha-cho-ba-me-2026-12-30.csv"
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

  it("buildLedgerCsv có UTF-8 BOM, đúng cột Loại giao dịch và tính đúng dòng tổng đã xác nhận", () => {
    const csv = buildLedgerCsv(
      [
        {
          transaction_date: "2026-12-30",
          user_id: "u1",
          amount: 3_500_000,
          entry_type: "CONTRIBUTION",
          status: "VERIFIED",
          note: 'Chị cả góp "tháng 12", đầy đủ',
        },
        {
          transaction_date: "2026-12-29",
          user_id: "u1",
          amount: 200_000,
          entry_type: "INTEREST",
          status: "VERIFIED",
          note: "Lãi tiết kiệm",
        },
        {
          transaction_date: "2026-12-28",
          user_id: "u1",
          amount: 700_000,
          entry_type: "EXPENSE",
          status: "VERIFIED",
          note: "Đặt cọc gạch",
        },
        {
          transaction_date: "2026-12-27",
          user_id: "u2",
          amount: 1_000_000,
          entry_type: "CONTRIBUTION",
          status: "PENDING",
          note: "Chờ kiểm tra\nngân hàng",
        },
        {
          transaction_date: "2026-12-25",
          user_id: "u2",
          amount: 500_000,
          entry_type: "CONTRIBUTION",
          status: "REJECTED",
          note: "Gửi nhầm ảnh",
        },
      ],
      { u1: "Chị cả", u2: "Em út" }
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(
      "Ngày đóng góp,Thành viên,Loại giao dịch,Số tiền (VNĐ),Trạng thái,Ghi chú"
    );
    expect(csv).toContain(
      '30/12/2026,Chị cả,Đóng góp,3500000,Đã xác nhận,"Chị cả góp ""tháng 12"", đầy đủ"'
    );
    expect(csv).toContain(
      "29/12/2026,Chị cả,Lãi tiết kiệm,200000,Đã xác nhận,Lãi tiết kiệm"
    );
    expect(csv).toContain(
      "28/12/2026,Chị cả,Giải ngân,-700000,Đã xác nhận,Đặt cọc gạch"
    );
    expect(csv).toContain(
      '27/12/2026,Em út,Đóng góp,1000000,Chờ xác nhận,"Chờ kiểm tra\nngân hàng"'
    );
    expect(csv).toContain(
      "25/12/2026,Em út,Đóng góp,500000,Từ chối,Gửi nhầm ảnh"
    );
    expect(csv.endsWith("Tổng cộng đã xác nhận,,,3000000,Đã xác nhận,")).toBe(
      true
    );
  });
});
