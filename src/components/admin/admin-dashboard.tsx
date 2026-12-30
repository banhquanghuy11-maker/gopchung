"use client";

import * as React from "react";
import {
  BellRing,
  CalendarClock,
  Loader2,
  Lock,
  Megaphone,
  MessageSquare,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Unlock,
  Users,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/toast-provider";
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_STATUSES,
  FEEDBACK_STATUS_LABELS,
  type FeedbackCategory,
  type FeedbackStatus,
  type MonthlySignupPoint,
} from "@/lib/adminHelpers";
import { formatDateVN } from "@/lib/format";
import { cn } from "@/lib/utils";

interface OverviewData {
  totalUsers: number;
  newUsers7d: number;
  newUsers30d: number;
  totalGoals: number;
  verifiedEntriesCount: number;
  pushDevicesCount: number;
  newFeedbackCount: number;
  monthlySignups: MonthlySignupPoint[];
}

interface AdminUserRow {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  goalsCount: number;
  hasPush: boolean;
  isBanned: boolean;
}

interface OperationsData {
  goals: Array<{
    id: string;
    name: string;
    category: string;
    status: string;
    memberCount: number;
    reminderDay: number;
    progressPercent: number;
    createdAt: string;
  }>;
  reminderLogs: Array<{
    id: string;
    goalId: string;
    goalName: string;
    userId: string;
    userName: string;
    periodMonth: string;
    sentAt: string;
  }>;
  pushStats: {
    totalDevices: number;
    uniqueUsers: number;
    byOS: Array<{ os: string; count: number }>;
  };
}

interface FeedbackItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category: FeedbackCategory;
  message: string;
  pageUrl: string | null;
  status: FeedbackStatus;
  adminNote: string;
  createdAt: string;
}

interface AuditLogItem {
  id: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

function formatDateTimeShort(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${min}`;
}

function SignupsChart({ points }: { points: MonthlySignupPoint[] }) {
  const maxVal = Math.max(1, ...points.map((p) => p.count));
  const width = 600;
  const height = 190;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.min(52, slotW * 0.56);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
      aria-label="Biểu đồ người dùng mới 6 tháng gần nhất"
    >
      {[0, 0.5, 1].map((r) => {
        const y = padTop + plotH * (1 - r);
        return (
          <g key={r}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeDasharray={r === 0 ? undefined : "4 4"}
            />
            <text
              x={padLeft - 8}
              y={y + 4}
              textAnchor="end"
              fontSize="11"
              className="fill-slate-500 dark:fill-slate-400"
            >
              {Math.round(maxVal * r)}
            </text>
          </g>
        );
      })}
      {points.map((pt, idx) => {
        const cx = padLeft + slotW * idx + slotW / 2;
        const barH = (pt.count / maxVal) * plotH;
        const baseY = padTop + plotH;
        return (
          <g key={pt.monthKey}>
            <rect
              x={cx - barW / 2}
              y={padTop}
              width={barW}
              height={plotH}
              rx={8}
              className="fill-slate-100 dark:fill-slate-800/60"
            />
            {pt.count > 0 && (
              <rect
                x={cx - barW / 2}
                y={baseY - barH}
                width={barW}
                height={barH}
                rx={8}
                className="fill-emerald-500 dark:fill-emerald-400"
              />
            )}
            <text
              x={cx}
              y={baseY - barH - 5}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              className="fill-slate-700 dark:fill-slate-200"
            >
              {pt.count > 0 ? pt.count : ""}
            </text>
            <text
              x={cx}
              y={height - 8}
              textAnchor="middle"
              fontSize="12"
              fontWeight="600"
              className="fill-slate-600 dark:fill-slate-400"
            >
              {pt.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function AdminDashboard({ currentAdminId }: { currentAdminId: string }) {
  const toast = useToast();
  const [activeTab, setActiveTab] = React.useState("overview");

  // Overview state
  const [overview, setOverview] = React.useState<OverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = React.useState(true);

  // Users state
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [userTotal, setUserTotal] = React.useState(0);
  const [userQuery, setUserQuery] = React.useState("");
  const [userPage, setUserPage] = React.useState(1);
  const [loadingUsers, setLoadingUsers] = React.useState(false);
  const [banTarget, setBanTarget] = React.useState<AdminUserRow | null>(null);
  const [togglingBan, setTogglingBan] = React.useState(false);

  // Operations state
  const [ops, setOps] = React.useState<OperationsData | null>(null);
  const [loadingOps, setLoadingOps] = React.useState(false);
  const [runningDryRun, setRunningDryRun] = React.useState(false);
  const [dryRunResult, setDryRunResult] = React.useState<{
    day: number;
    periodMonth: string;
    matchedGoals: number;
    wouldSend: number;
    skipped: number;
  } | null>(null);

  // Broadcast state
  const [bcTitle, setBcTitle] = React.useState("");
  const [bcBody, setBcBody] = React.useState("");
  const [bcLink, setBcLink] = React.useState("/dashboard");
  const [bcAudience, setBcAudience] = React.useState<"all" | "push_only">("all");
  const [bcSendPush, setBcSendPush] = React.useState(true);
  const [bcConfirmOpen, setBcConfirmOpen] = React.useState(false);
  const [bcSending, setBcSending] = React.useState(false);

  // Feedback & Audit state
  const [feedbackItems, setFeedbackItems] = React.useState<FeedbackItem[]>([]);
  const [feedbackFilter, setFeedbackFilter] = React.useState<"ALL" | FeedbackStatus>("ALL");
  const [loadingFeedback, setLoadingFeedback] = React.useState(false);
  const [savingFeedbackId, setSavingFeedbackId] = React.useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = React.useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = React.useState<AuditLogItem[]>([]);

  const loadOverview = React.useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        setOverview((await res.json()) as OverviewData);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadUsers = React.useCallback(async (page: number, q: string) => {
    setLoadingUsers(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        perPage: "20",
        q,
      });
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          users: AdminUserRow[];
          total: number;
        };
        setUsers(data.users);
        setUserTotal(data.total);
      }
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  const loadOps = React.useCallback(async () => {
    setLoadingOps(true);
    try {
      const res = await fetch("/api/admin/operations");
      if (res.ok) {
        setOps((await res.json()) as OperationsData);
      }
    } finally {
      setLoadingOps(false);
    }
  }, []);

  const loadFeedbackAndAudit = React.useCallback(async (status: string) => {
    setLoadingFeedback(true);
    try {
      const [fbRes, auditRes] = await Promise.all([
        fetch(`/api/admin/feedback?status=${encodeURIComponent(status)}`),
        fetch("/api/admin/audit-logs"),
      ]);
      if (fbRes.ok) {
        const fbData = (await fbRes.json()) as { items: FeedbackItem[] };
        setFeedbackItems(fbData.items);
        const drafts: Record<string, string> = {};
        for (const it of fbData.items) {
          drafts[it.id] = it.adminNote;
        }
        setNoteDrafts(drafts);
      }
      if (auditRes.ok) {
        const auditData = (await auditRes.json()) as { logs: AuditLogItem[] };
        setAuditLogs(auditData.logs);
      }
    } finally {
      setLoadingFeedback(false);
    }
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/admin/overview");
        if (!cancelled && res.ok) {
          setOverview((await res.json()) as OverviewData);
        }
      } finally {
        if (!cancelled) {
          setLoadingOverview(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (activeTab === "users") {
        void loadUsers(userPage, userQuery);
      } else if (activeTab === "operations") {
        void loadOps();
      } else if (activeTab === "feedback") {
        void loadFeedbackAndAudit(feedbackFilter);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [activeTab, userPage, userQuery, feedbackFilter, loadUsers, loadOps, loadFeedbackAndAudit]);

  const handleConfirmBan = async () => {
    if (!banTarget) return;
    setTogglingBan(true);
    const action = banTarget.isBanned ? "unban" : "ban";
    try {
      const res = await fetch(`/api/admin/users/${banTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Không cập nhật được trạng thái.");
        return;
      }
      toast.success(
        action === "ban" ? "Đã khóa tạm tài khoản." : "Đã mở lại tài khoản."
      );
      setBanTarget(null);
      void loadUsers(userPage, userQuery);
    } finally {
      setTogglingBan(false);
    }
  };

  const handleDryRun = async () => {
    setRunningDryRun(true);
    try {
      const res = await fetch("/api/admin/reminders/dry-run", {
        method: "POST",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(data?.error ?? "Không chạy thử được kiểm tra nhắc quỹ.");
        return;
      }
      setDryRunResult(data);
      toast.success("Đã chạy thử kiểm tra nhắc quỹ (không gửi thật).");
    } finally {
      setRunningDryRun(false);
    }
  };

  const handleSendBroadcast = async () => {
    setBcSending(true);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: bcTitle,
          body: bcBody,
          link: bcLink,
          audience: bcAudience,
          sendPush: bcSendPush,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
        recipients?: number;
        pushSent?: number;
      } | null;
      if (!res.ok) {
        toast.error(data?.error ?? "Gửi thông báo thất bại.");
        return;
      }
      toast.success(
        `Đã gửi tới ${data?.recipients ?? 0} tài khoản (Web Push: ${data?.pushSent ?? 0} thiết bị).`
      );
      setBcConfirmOpen(false);
      setBcTitle("");
      setBcBody("");
      void loadOverview();
    } finally {
      setBcSending(false);
    }
  };

  const handleSaveFeedback = async (id: string, status: FeedbackStatus) => {
    setSavingFeedbackId(id);
    try {
      const res = await fetch(`/api/admin/feedback/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          adminNote: noteDrafts[id] ?? "",
        }),
      });
      if (!res.ok) {
        toast.error("Chưa lưu được cập nhật góp ý.");
        return;
      }
      toast.success("Đã cập nhật trạng thái góp ý!");
      void loadFeedbackAndAudit(feedbackFilter);
      void loadOverview();
    } finally {
      setSavingFeedbackId(null);
    }
  };

  const estimatedRecipients =
    bcAudience === "push_only"
      ? ops?.pushStats.uniqueUsers ?? overview?.pushDevicesCount ?? 0
      : overview?.totalUsers ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <ShieldCheck className="size-3.5" />
            Trung tâm Quản trị (Super Admin)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Điều hành CoNest
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Chỉ hiển thị metadata vận hành. Không bao giờ truy cập chi tiêu cá
            nhân, ảnh biên lai hay số tài khoản ngân hàng.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void loadOverview();
            if (activeTab === "users") void loadUsers(userPage, userQuery);
            if (activeTab === "operations") void loadOps();
            if (activeTab === "feedback") void loadFeedbackAndAudit(feedbackFilter);
          }}
          className="h-9 rounded-xl font-semibold w-fit"
        >
          <RefreshCw className="size-4" />
          Làm mới
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="h-auto p-1 flex flex-wrap justify-start gap-1">
          <TabsTrigger value="overview" className="px-3.5 py-2 text-xs sm:text-sm font-semibold">
            Tổng quan
          </TabsTrigger>
          <TabsTrigger value="users" className="px-3.5 py-2 text-xs sm:text-sm font-semibold">
            Người dùng
          </TabsTrigger>
          <TabsTrigger value="operations" className="px-3.5 py-2 text-xs sm:text-sm font-semibold">
            Quỹ &amp; Vận hành
          </TabsTrigger>
          <TabsTrigger value="broadcast" className="px-3.5 py-2 text-xs sm:text-sm font-semibold">
            Gửi thông báo
          </TabsTrigger>
          <TabsTrigger value="feedback" className="px-3.5 py-2 text-xs sm:text-sm font-semibold">
            Góp ý &amp; Nhật ký
            {(overview?.newFeedbackCount ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {overview?.newFeedbackCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: TỔNG QUAN */}
        <TabsContent value="overview" className="mt-0 space-y-5">
          {loadingOverview && !overview ? (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-24 rounded-2xl bg-card border border-border" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { label: "Tổng người dùng", value: overview?.totalUsers ?? 0, sub: `+${overview?.newUsers7d ?? 0} trong 7 ngày` },
                  { label: "User mới (30 ngày)", value: overview?.newUsers30d ?? 0, sub: "Đăng ký gần đây" },
                  { label: "Tổng số quỹ", value: overview?.totalGoals ?? 0, sub: "Đang hoạt động & lưu trữ" },
                  { label: "Giao dịch đã duyệt", value: overview?.verifiedEntriesCount ?? 0, sub: "Trạng thái VERIFIED" },
                  { label: "Thiết bị Web Push", value: overview?.pushDevicesCount ?? 0, sub: "Đang đăng ký nhận thông báo" },
                  { label: "Góp ý mới", value: overview?.newFeedbackCount ?? 0, sub: "Chờ xử lý (NEW)" },
                ].map((kpi) => (
                  <Card key={kpi.label} className="rounded-2xl shadow-sm bg-card">
                    <CardContent className="p-4 sm:p-5 space-y-1">
                      <p className="text-xs font-medium text-muted-foreground">
                        {kpi.label}
                      </p>
                      <p className="text-2xl sm:text-3xl font-bold text-foreground tabular-nums">
                        {kpi.value}
                      </p>
                      <p className="text-[11px] text-muted-foreground">{kpi.sub}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <Card className="rounded-2xl shadow-sm bg-card">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                    <Users className="size-4 text-primary" />
                    Người dùng mới 6 tháng gần nhất
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <SignupsChart points={overview?.monthlySignups ?? []} />
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* TAB 2: NGƯỜI DÙNG */}
        <TabsContent value="users" className="mt-0 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Tìm theo email hoặc tên..."
                value={userQuery}
                onChange={(e) => {
                  setUserQuery(e.target.value);
                  setUserPage(1);
                }}
                className="h-10 pl-9 rounded-xl"
              />
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              Tổng cộng: <strong>{userTotal}</strong> tài khoản
            </p>
          </div>

          <Card className="rounded-2xl shadow-sm overflow-hidden bg-card">
            {loadingUsers ? (
              <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Đang tải danh sách người dùng...
              </div>
            ) : users.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">
                Không tìm thấy người dùng phù hợp.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-b border-border">
                    <tr>
                      <th className="px-4 py-3">Thành viên</th>
                      <th className="px-4 py-3">Tạo / Đăng nhập gần nhất</th>
                      <th className="px-4 py-3 text-center">Quỹ</th>
                      <th className="px-4 py-3 text-center">Push</th>
                      <th className="px-4 py-3 text-center">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {users.map((u) => {
                      const isSelf = u.id === currentAdminId;
                      return (
                        <tr key={u.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5 min-w-[200px]">
                              <UserAvatar
                                userId={u.id}
                                name={u.fullName}
                                avatarUrl={u.avatarUrl}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-foreground truncate">
                                  {u.fullName}
                                  {isSelf ? " (Bạn)" : ""}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                            <div>Tạo: {formatDateTimeShort(u.createdAt)}</div>
                            <div>Gần nhất: {formatDateTimeShort(u.lastSignInAt)}</div>
                          </td>
                          <td className="px-4 py-3 text-center font-semibold tabular-nums">
                            {u.goalsCount}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {u.hasPush ? (
                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800 text-[11px]">
                                Đã bật
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">Chưa</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">
                            {u.isBanned ? (
                              <Badge variant="destructive" className="text-[11px]">
                                Đã khóa
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[11px]">
                                Hoạt động
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant={u.isBanned ? "outline" : "ghost"}
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? "Không thể tự khóa chính mình"
                                  : u.isBanned
                                    ? "Mở lại tài khoản"
                                    : "Khóa tạm tài khoản"
                              }
                              onClick={() => setBanTarget(u)}
                              className={cn(
                                "h-8 text-xs font-semibold",
                                !u.isBanned && "text-destructive hover:bg-destructive/10"
                              )}
                            >
                              {u.isBanned ? (
                                <>
                                  <Unlock className="size-3.5" />
                                  Mở khóa
                                </>
                              ) : (
                                <>
                                  <Lock className="size-3.5" />
                                  Khóa
                                </>
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {userTotal > 20 && (
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={userPage <= 1}
                onClick={() => setUserPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <span className="text-xs text-muted-foreground px-2 tabular-nums">
                Trang {userPage}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={userPage * 20 >= userTotal}
                onClick={() => setUserPage((p) => p + 1)}
              >
                Trang sau
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 3: QUỸ & VẬN HÀNH */}
        <TabsContent value="operations" className="mt-0 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="rounded-2xl shadow-sm bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Smartphone className="size-4 text-primary" />
                  Thống kê thiết bị Web Push
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground tabular-nums">
                  <strong>{ops?.pushStats.totalDevices ?? 0}</strong> thiết bị từ{" "}
                  <strong>{ops?.pushStats.uniqueUsers ?? 0}</strong> người dùng
                </p>
                <div className="flex flex-wrap gap-2">
                  {(ops?.pushStats.byOS ?? []).map((item) => (
                    <Badge key={item.os} variant="secondary" className="text-xs font-semibold tabular-nums">
                      {item.os}: {item.count}
                    </Badge>
                  ))}
                  {(ops?.pushStats.byOS ?? []).length === 0 && (
                    <span className="text-xs text-muted-foreground">Chưa có thiết bị đăng ký.</span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-sm bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <CalendarClock className="size-4 text-primary" />
                  Kiểm tra nhắc quỹ tự động (Dry-run)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Chạy thử phía server theo múi giờ Việt Nam (không ghi log, không
                  gửi thông báo thật, không lộ `CRON_SECRET`).
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={runningDryRun}
                  onClick={handleDryRun}
                  className="h-9 rounded-xl font-bold"
                >
                  {runningDryRun ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Play className="size-4" />
                  )}
                  Chạy thử kiểm tra nhắc quỹ
                </Button>
                {dryRunResult && (
                  <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 tabular-nums">
                    Ngày {dryRunResult.day} ({dryRunResult.periodMonth}): khớp{" "}
                    {dryRunResult.matchedGoals} quỹ · sẽ gửi{" "}
                    {dryRunResult.wouldSend} nhắc · bỏ qua {dryRunResult.skipped}.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-2xl shadow-sm overflow-hidden bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Danh sách quỹ (chỉ metadata, không lộ sao kê / STK)
              </CardTitle>
            </CardHeader>
            {loadingOps ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Đang tải...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-y border-border">
                    <tr>
                      <th className="px-4 py-2.5">Tên quỹ</th>
                      <th className="px-4 py-2.5">Chủ đề</th>
                      <th className="px-4 py-2.5 text-center">Thành viên</th>
                      <th className="px-4 py-2.5 text-center">Ngày nhắc</th>
                      <th className="px-4 py-2.5">Tiến độ</th>
                      <th className="px-4 py-2.5">Ngày bắt đầu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {(ops?.goals ?? []).map((g) => (
                      <tr key={g.id}>
                        <td className="px-4 py-2.5 font-semibold">{g.name}</td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{g.category}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">{g.memberCount}</td>
                        <td className="px-4 py-2.5 text-center tabular-nums">Ngày {g.reminderDay}</td>
                        <td className="px-4 py-2.5 min-w-[140px]">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.min(100, g.progressPercent)}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold tabular-nums">
                              {g.progressPercent}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground tabular-nums">
                          {formatDateVN(String(g.createdAt).slice(0, 10))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card className="rounded-2xl shadow-sm overflow-hidden bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Nhật ký nhắc đóng quỹ gần nhất (30 dòng)
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground border-y border-border">
                  <tr>
                    <th className="px-4 py-2.5">Quỹ</th>
                    <th className="px-4 py-2.5">Thành viên</th>
                    <th className="px-4 py-2.5">Kỳ tháng</th>
                    <th className="px-4 py-2.5">Thời điểm gửi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {(ops?.reminderLogs ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-muted-foreground">
                        Chưa có bản ghi nhắc quỹ nào.
                      </td>
                    </tr>
                  ) : (
                    (ops?.reminderLogs ?? []).map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2 font-medium">{log.goalName}</td>
                        <td className="px-4 py-2 text-xs">{log.userName}</td>
                        <td className="px-4 py-2 text-xs font-mono">{log.periodMonth}</td>
                        <td className="px-4 py-2 text-xs text-muted-foreground tabular-nums">
                          {formatDateTimeShort(log.sentAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* TAB 4: GỬI THÔNG BÁO HỆ THỐNG */}
        <TabsContent value="broadcast" className="mt-0">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="rounded-2xl shadow-sm bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Megaphone className="size-5 text-indigo-600 dark:text-indigo-400" />
                  Soạn thông báo hệ thống
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="bc-title">Tiêu đề *</Label>
                  <Input
                    id="bc-title"
                    maxLength={120}
                    placeholder="VD: CoNest vừa cập nhật tính năng mới"
                    value={bcTitle}
                    onChange={(e) => setBcTitle(e.target.value)}
                    className="h-11"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="bc-body">Nội dung *</Label>
                  <textarea
                    id="bc-body"
                    rows={4}
                    maxLength={600}
                    placeholder="Mô tả ngắn gọn, hữu ích cho gia đình..."
                    value={bcBody}
                    onChange={(e) => setBcBody(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bc-link">Đường dẫn nội bộ</Label>
                    <Input
                      id="bc-link"
                      placeholder="/dashboard"
                      value={bcLink}
                      onChange={(e) => setBcLink(e.target.value)}
                      className="h-10 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="bc-audience">Đối tượng nhận</Label>
                    <select
                      id="bc-audience"
                      value={bcAudience}
                      onChange={(e) =>
                        setBcAudience(e.target.value as "all" | "push_only")
                      }
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm font-medium"
                    >
                      <option value="all">Tất cả người dùng</option>
                      <option value="push_only">Chỉ người đã bật Web Push</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bcSendPush}
                    onChange={(e) => setBcSendPush(e.target.checked)}
                    className="size-4 accent-primary"
                  />
                  Đẩy luôn ra màn hình khóa (Web Push)
                </label>

                <Button
                  type="button"
                  size="lg"
                  disabled={bcTitle.trim().length < 2 || bcBody.trim().length < 2}
                  onClick={() => {
                    if (!ops) void loadOps();
                    setBcConfirmOpen(true);
                  }}
                  className="w-full h-11 font-bold rounded-xl"
                >
                  <Send className="size-4" />
                  Gửi thông báo hệ thống
                </Button>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-sm bg-card h-fit">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Xem trước thông báo</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/50 dark:bg-indigo-950/35 p-4 flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300">
                    <Megaphone className="size-5" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold text-sm text-foreground">
                      {bcTitle.trim() || "Tiêu đề thông báo hệ thống"}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">
                      {bcBody.trim() ||
                        "Nội dung thông báo sẽ xuất hiện trong quả chuông và màn hình khóa (nếu bật Web Push)."}
                    </p>
                    <p className="text-[11px] font-mono text-indigo-700 dark:text-indigo-300 pt-1">
                      Đích mở: {bcLink || "/dashboard"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 5: GÓP Ý & NHẬT KÝ */}
        <TabsContent value="feedback" className="mt-0 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {(["ALL", ...FEEDBACK_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFeedbackFilter(st)}
                className={cn(
                  "h-8 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  feedbackFilter === st
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-muted"
                )}
              >
                {st === "ALL" ? "Tất cả" : FEEDBACK_STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          <Card className="rounded-2xl shadow-sm bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="size-4 text-primary" />
                Góp ý &amp; Báo lỗi từ người dùng ({feedbackItems.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loadingFeedback ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Đang tải...</div>
              ) : feedbackItems.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Chưa có góp ý nào trong mục này.
                </p>
              ) : (
                feedbackItems.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-border bg-background/60 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-foreground">
                            {fb.userName}
                          </span>
                          <Badge variant="secondary" className="text-[11px]">
                            {FEEDBACK_CATEGORY_LABELS[fb.category] ?? fb.category}
                          </Badge>
                          {fb.pageUrl && (
                            <span className="text-[11px] font-mono text-muted-foreground">
                              {fb.pageUrl}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {fb.userEmail} · {formatDateTimeShort(fb.createdAt)}
                        </p>
                      </div>

                      <select
                        value={fb.status}
                        disabled={savingFeedbackId === fb.id}
                        onChange={(e) =>
                          handleSaveFeedback(fb.id, e.target.value as FeedbackStatus)
                        }
                        className="h-8 rounded-lg border border-input bg-card px-2.5 text-xs font-semibold"
                      >
                        {FEEDBACK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {FEEDBACK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                      {fb.message}
                    </p>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        placeholder="Ghi chú xử lý nội bộ..."
                        value={noteDrafts[fb.id] ?? ""}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({
                            ...prev,
                            [fb.id]: e.target.value,
                          }))
                        }
                        className="h-9 text-xs flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={savingFeedbackId === fb.id}
                        onClick={() => handleSaveFeedback(fb.id, fb.status)}
                        className="h-9 text-xs font-semibold"
                      >
                        Lưu ghi chú
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm overflow-hidden bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldAlert className="size-4 text-primary" />
                Nhật ký thao tác Admin (50 gần nhất)
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 uppercase text-muted-foreground border-y border-border">
                  <tr>
                    <th className="px-4 py-2.5">Admin</th>
                    <th className="px-4 py-2.5">Hành động</th>
                    <th className="px-4 py-2.5">Đối tượng</th>
                    <th className="px-4 py-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                        Chưa có thao tác nào được ghi lại.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="px-4 py-2 font-semibold">{log.adminName}</td>
                        <td className="px-4 py-2 font-mono">{log.action}</td>
                        <td className="px-4 py-2 text-muted-foreground">
                          {log.targetType}
                          {log.targetId ? ` (${log.targetId.slice(0, 8)})` : ""}
                        </td>
                        <td className="px-4 py-2 text-muted-foreground tabular-nums">
                          {formatDateTimeShort(log.createdAt)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog xác nhận khóa / mở khóa user */}
      <Dialog
        open={Boolean(banTarget)}
        onOpenChange={(next) => {
          if (!next) setBanTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {banTarget?.isBanned ? "Mở khóa tài khoản?" : "Khóa tạm tài khoản?"}
            </DialogTitle>
            <DialogDescription>
              {banTarget?.isBanned
                ? `Cho phép "${banTarget.fullName}" (${banTarget.email}) đăng nhập lại vào CoNest.`
                : `Tạm khóa "${banTarget?.fullName}" (${banTarget?.email}) không cho đăng nhập mới.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanTarget(null)} disabled={togglingBan}>
              Hủy
            </Button>
            <Button
              variant={banTarget?.isBanned ? "default" : "destructive"}
              disabled={togglingBan}
              onClick={handleConfirmBan}
              className="font-bold"
            >
              {togglingBan ? <Loader2 className="size-4 animate-spin" /> : "Xác nhận"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog xác nhận gửi broadcast */}
      <Dialog open={bcConfirmOpen} onOpenChange={setBcConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Xác nhận gửi thông báo hệ thống</DialogTitle>
            <DialogDescription>
              Gửi tới khoảng <strong>{estimatedRecipients}</strong> người dùng (
              {bcAudience === "push_only" ? "chỉ người đã bật Web Push" : "toàn bộ hệ thống"}
              ){bcSendPush ? " kèm đẩy ra màn hình khóa." : "."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBcConfirmOpen(false)} disabled={bcSending}>
              Hủy
            </Button>
            <Button disabled={bcSending} onClick={handleSendBroadcast} className="font-bold">
              {bcSending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <>
                  <BellRing className="size-4" />
                  Gửi ngay
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
