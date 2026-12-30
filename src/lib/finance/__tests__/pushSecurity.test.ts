import { describe, expect, it } from "vitest";
import {
  canSendPushEvent,
  filterPushRecipients,
  isValidHttpsEndpoint,
  sanitizeInternalLink,
} from "../../pushSecurity";

describe("pushSecurity helpers", () => {
  it("isValidHttpsEndpoint chỉ chấp nhận URL HTTPS hợp lệ", () => {
    expect(
      isValidHttpsEndpoint("https://fcm.googleapis.com/fcm/send/abc123")
    ).toBe(true);
    expect(
      isValidHttpsEndpoint("https://web.push.apple.com/QABCD1234")
    ).toBe(true);
    expect(isValidHttpsEndpoint("http://insecure.example.com/push")).toBe(false);
    expect(isValidHttpsEndpoint("javascript:alert(1)")).toBe(false);
    expect(isValidHttpsEndpoint("")).toBe(false);
    expect(isValidHttpsEndpoint(null)).toBe(false);
  });

  it("sanitizeInternalLink chỉ giữ đường dẫn nội bộ bắt đầu bằng /", () => {
    expect(sanitizeInternalLink("/goals/abc-123")).toBe("/goals/abc-123");
    expect(sanitizeInternalLink("/profile")).toBe("/profile");
    expect(sanitizeInternalLink("https://evil.com")).toBe("/dashboard");
    expect(sanitizeInternalLink("//evil.com/phish")).toBe("/dashboard");
    expect(sanitizeInternalLink("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeInternalLink("/goals/1\r\nInject")).toBe("/dashboard");
    expect(sanitizeInternalLink(undefined, "/home")).toBe("/home");
  });

  it("filterPushRecipients loại trùng, lọc đúng thành viên quỹ và loại người gửi", () => {
    const result = filterPushRecipients({
      recipientIds: ["u1", "u2", "u2", "u3", "outsider", "  "],
      validMemberIds: ["u1", "u2", "u3"],
      excludeIds: ["u1"],
    });
    expect(result).toEqual(["u2", "u3"]);
  });

  it("canSendPushEvent giới hạn ENTRY_CONFIRMED / ENTRY_REJECTED cho OWNER và TREASURER", () => {
    expect(canSendPushEvent("OWNER", "ENTRY_CONFIRMED")).toBe(true);
    expect(canSendPushEvent("TREASURER", "ENTRY_REJECTED")).toBe(true);
    expect(canSendPushEvent("MEMBER", "ENTRY_CONFIRMED")).toBe(false);
    expect(canSendPushEvent("VIEWER", "ENTRY_REJECTED")).toBe(false);
    expect(canSendPushEvent("MEMBER", "PENDING_ENTRY")).toBe(true);
    expect(canSendPushEvent("MEMBER", "REACTION")).toBe(true);
    expect(canSendPushEvent(null, "GOAL_UPDATE")).toBe(false);
  });
});
