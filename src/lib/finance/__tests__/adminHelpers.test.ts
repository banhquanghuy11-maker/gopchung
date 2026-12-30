import { describe, expect, it } from "vitest";
import {
  canToggleUserBan,
  classifyUserAgentOS,
  computeMonthlySignupsChart,
  validateBroadcastPayload,
} from "../../adminHelpers";

describe("adminHelpers", () => {
  it("validateBroadcastPayload kiểm tra độ dài, link nội bộ và đối tượng nhận", () => {
    const valid = validateBroadcastPayload({
      title: "Cập nhật v1.5",
      body: "CoNest vừa bổ sung tính năng mới cho cả nhà!",
      link: "/dashboard",
      audience: "all",
      sendPush: true,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.link).toBe("/dashboard");
      expect(valid.data.sendPush).toBe(true);
    }

    expect(
      validateBroadcastPayload({
        title: "A",
        body: "Nội dung hợp lệ",
        link: "/dashboard",
        audience: "all",
        sendPush: false,
      }).ok
    ).toBe(false);

    expect(
      validateBroadcastPayload({
        title: "Tiêu đề dài",
        body: "x".repeat(605),
        link: "/dashboard",
        audience: "all",
        sendPush: false,
      }).ok
    ).toBe(false);

    expect(
      validateBroadcastPayload({
        title: "Thông báo",
        body: "Nội dung hợp lệ",
        link: "https://evil.example.com",
        audience: "all",
        sendPush: false,
      }).ok
    ).toBe(false);

    expect(
      validateBroadcastPayload({
        title: "Thông báo",
        body: "Nội dung hợp lệ",
        link: "//evil.example.com",
        audience: "push_only",
        sendPush: true,
      }).ok
    ).toBe(false);
  });

  it("canToggleUserBan cấm admin tự khóa chính mình", () => {
    expect(canToggleUserBan("admin-1", "admin-1")).toBe(false);
    expect(canToggleUserBan("admin-1", "user-2")).toBe(true);
    expect(canToggleUserBan("", "user-2")).toBe(false);
    expect(canToggleUserBan("admin-1", "")).toBe(false);
  });

  it("classifyUserAgentOS phân loại chính xác hệ điều hành từ user_agent", () => {
    expect(classifyUserAgentOS("Mozilla/5.0 (iPhone; CPU iPhone OS 17_4)")).toBe("iOS");
    expect(classifyUserAgentOS("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("iOS");
    expect(classifyUserAgentOS("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("Android");
    expect(classifyUserAgentOS("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("Windows");
    expect(classifyUserAgentOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4)")).toBe("macOS");
    expect(classifyUserAgentOS("Mozilla/5.0 (X11; Ubuntu; Linux x86_64)")).toBe("Linux");
    expect(classifyUserAgentOS(null)).toBe("Khác");
  });

  it("computeMonthlySignupsChart gom đúng 6 tháng gần nhất", () => {
    const chart = computeMonthlySignupsChart(
      [
        "2026-10-01T00:00:00Z",
        "2026-12-05T00:00:00Z",
        "2026-12-20T00:00:00Z",
        "2026-01-10T00:00:00Z", // ngoài 6 tháng
      ],
      new Date(2026, 11, 30)
    );
    expect(chart).toHaveLength(6);
    expect(chart[0]).toEqual({ monthKey: "2026-07", label: "T7", count: 0 });
    expect(chart[3]).toEqual({ monthKey: "2026-10", label: "T10", count: 1 });
    expect(chart[5]).toEqual({ monthKey: "2026-12", label: "T12", count: 2 });
  });
});
