import { describe, expect, it } from "vitest";
import {
  buildReminderMessage,
  getEntryVietnamPeriodMonth,
  getVietnamDateParts,
  selectMembersToRemind,
  verifyBearerSecret,
} from "../../monthlyReminders";

describe("monthlyReminders helpers", () => {
  it("getVietnamDateParts xử lý chuẩn ranh giới 17:00 UTC = 00:00 ICT ngày hôm sau", () => {
    // 2026-12-31 16:59 UTC => 23:59 ICT 31/12/2026
    expect(getVietnamDateParts(new Date("2026-12-31T16:59:00Z"))).toEqual({
      year: 2026,
      month: 12,
      day: 31,
      periodMonth: "2026-12",
    });

    // 2026-12-31 17:00 UTC => 00:00 ICT 01/01/2027
    expect(getVietnamDateParts(new Date("2026-12-31T17:00:00Z"))).toEqual({
      year: 2027,
      month: 1,
      day: 1,
      periodMonth: "2027-01",
    });

    expect(getEntryVietnamPeriodMonth("2026-12-31T17:30:00Z")).toBe("2027-01");
    expect(getEntryVietnamPeriodMonth("2026-12-05")).toBe("2026-12");
  });

  it("verifyBearerSecret kiểm tra đúng token bằng timingSafeEqual và từ chối thiếu secret", () => {
    expect(verifyBearerSecret("Bearer my-secret-123", "my-secret-123")).toBe(true);
    expect(verifyBearerSecret("bearer my-secret-123", "my-secret-123")).toBe(true);
    expect(verifyBearerSecret("Bearer wrong-secret", "my-secret-123")).toBe(false);
    expect(verifyBearerSecret("Bearer short", "my-secret-123")).toBe(false);
    expect(verifyBearerSecret("my-secret-123", "my-secret-123")).toBe(false);
    expect(verifyBearerSecret(null, "my-secret-123")).toBe(false);
    expect(verifyBearerSecret("Bearer any", "")).toBe(false);
    expect(verifyBearerSecret("Bearer any", undefined)).toBe(false);
  });

  it("selectMembersToRemind bỏ qua quỹ đã lưu trữ hoặc đã đạt 100% mục tiêu", () => {
    const archived = selectMembersToRemind({
      goalStatus: "ARCHIVED",
      targetAmount: 100_000_000,
      entries: [],
      members: [{ user_id: "u1", role: "OWNER" }],
      periodMonth: "2026-12",
      alreadyLoggedUserIds: [],
    });
    expect(archived.skipReason).toBe("inactive");
    expect(archived.userIdsToRemind).toEqual([]);

    const completed = selectMembersToRemind({
      goalStatus: "ACTIVE",
      targetAmount: 100_000_000,
      entries: [
        { user_id: "u1", amount: 95_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-11-01" },
        { user_id: "u1", amount: 5_000_000, status: "VERIFIED", entry_type: "INTEREST", transaction_date: "2026-12-01" },
      ],
      members: [{ user_id: "u1", role: "OWNER" }],
      periodMonth: "2026-12",
      alreadyLoggedUserIds: [],
    });
    expect(completed.skipReason).toBe("completed");
    expect(completed.userIdsToRemind).toEqual([]);
  });

  it("selectMembersToRemind bỏ qua người đã góp (VERIFIED/PENDING), VIEWER và người đã có log nhắc", () => {
    const res = selectMembersToRemind({
      goalStatus: "ACTIVE",
      targetAmount: 500_000_000,
      entries: [
        // u1 đã xác nhận trong T12 -> không nhắc
        { user_id: "u1", amount: 5_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-12-02" },
        // u2 đã gửi PENDING trong T12 -> không nhắc
        { user_id: "u2", amount: 3_000_000, status: "PENDING", entry_type: "CONTRIBUTION", transaction_date: "2026-12-04" },
        // u3 bị REJECTED trong T12 -> vẫn nhắc
        { user_id: "u3", amount: 3_000_000, status: "REJECTED", entry_type: "CONTRIBUTION", transaction_date: "2026-12-04" },
        // u4 có khoản INTEREST (không phải CONTRIBUTION) -> vẫn nhắc
        { user_id: "u4", amount: 300_000, status: "VERIFIED", entry_type: "INTEREST", transaction_date: "2026-12-04" },
        // u5 đã góp T11 nhưng chưa góp T12 -> nhắc
        { user_id: "u5", amount: 2_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-11-30" },
        // u6 góp đúng 17:00 UTC ngày 30/11 (tức 00:00 ICT ngày 01/12) -> KHÔNG nhắc
        { user_id: "u6", amount: 2_000_000, status: "VERIFIED", entry_type: "CONTRIBUTION", transaction_date: "2026-11-30T17:00:00Z" },
      ],
      members: [
        { user_id: "u1", role: "OWNER" },
        { user_id: "u2", role: "MEMBER" },
        { user_id: "u3", role: "MEMBER" },
        { user_id: "u4", role: "TREASURER" },
        { user_id: "u5", role: "MEMBER" },
        { user_id: "u6", role: "MEMBER" },
        { user_id: "u7", role: "MEMBER" }, // đã nằm trong goal_reminder_logs
        { user_id: "viewer1", role: "VIEWER" },
      ],
      periodMonth: "2026-12",
      alreadyLoggedUserIds: ["u7"],
    });

    expect(res.skipReason).toBeNull();
    expect(res.userIdsToRemind).toEqual(["u3", "u4", "u5"]);
    expect(res.skippedAlreadyContributed).toBe(3); // u1, u2, u6
    expect(res.skippedAlreadyLogged).toBe(1); // u7
  });

  it("chạy lần thứ 2 với cùng danh sách đã log sẽ không gửi trùng", () => {
    const secondRun = selectMembersToRemind({
      goalStatus: "ACTIVE",
      targetAmount: 500_000_000,
      entries: [],
      members: [
        { user_id: "u1", role: "OWNER" },
        { user_id: "u2", role: "MEMBER" },
      ],
      periodMonth: "2026-12",
      alreadyLoggedUserIds: ["u1", "u2"],
    });
    expect(secondRun.userIdsToRemind).toEqual([]);
    expect(secondRun.skippedAlreadyLogged).toBe(2);
  });

  it("buildReminderMessage tạo thông điệp ấm áp và không lộ số tiền", () => {
    const msg = buildReminderMessage("Xây nhà cho ba mẹ", 5);
    expect(msg.title).toBe("Nhắc nhẹ góp quỹ");
    expect(msg.body).toContain("ngày 5");
    expect(msg.body).toContain("Xây nhà cho ba mẹ");
    expect(msg.body).not.toMatch(/\d{3,}/);
  });
});
