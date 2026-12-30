export type GoalMemberRole = "OWNER" | "TREASURER" | "MEMBER" | "VIEWER";
export type GoalStatus = "ACTIVE" | "COMPLETED" | "ARCHIVED";
export type LedgerEntryType = "DEPOSIT" | "INTEREST" | "WITHDRAWAL" | "ADJUSTMENT";
export type EntryType = "CONTRIBUTION" | "INTEREST" | "EXPENSE";
export type LedgerEntryStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type ExpenseCategory = "Ăn uống" | "Di chuyển" | "Sinh hoạt" | "Khác";
export type ReactionEmoji = "heart" | "clap" | "fire";

export interface ProfileRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  nickname: string | null;
  bio: string | null;
}

export interface EntryReactionRow {
  id: string;
  entry_id: string;
  user_id: string;
  emoji: ReactionEmoji;
}

export interface GoalRow {
  id: string;
  name: string;
  description: string | null;
  target_amount: number;
  inflation_rate: number;
  expected_yield_rate: number;
  start_date: string; // YYYY-MM-DD
  invite_code: string;
  status: string;
  created_by: string;
  bank_bin: string | null;
  bank_name: string | null;
  bank_account_no: string | null;
  bank_account_name: string | null;
  category: string;
  cover_image: string;
  reminder_day?: number | null;
}

export interface GoalMilestoneRow {
  id: string;
  goal_id: string;
  title: string;
  target_amount: number;
  sort_order: number;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  goal_id: string | null;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

export interface GoalPreviewRow {
  id: string;
  name: string;
  description: string | null;
  target_amount: number;
  category: string;
  cover_image: string;
  member_count: number;
}

export interface GoalMemberRow {
  goal_id: string;
  user_id: string;
  role: GoalMemberRole;
}

export interface ContributionPhaseRow {
  id: string;
  goal_id: string;
  user_id: string;
  label: string | null;
  start_month: number;
  end_month: number | null;
  monthly_amount: number;
}

export interface LedgerEntryRow {
  id: string;
  goal_id: string;
  user_id: string;
  amount: number;
  type: LedgerEntryType;
  entry_type?: EntryType | null;
  status: LedgerEntryStatus;
  receipt_url: string | null;
  note: string | null;
  transaction_date: string; // YYYY-MM-DD
  reference_entry_id: string | null;
  idempotency_key: string | null;
  verified_by: string | null;
  verified_at: string | null;
}

export interface PersonalBudgetRow {
  id: string;
  user_id: string;
  month_year: string; // YYYY-MM
  monthly_income: number;
  fixed_expenses: number;
}

export interface DailyExpenseRow {
  id: string;
  user_id: string;
  amount: number;
  category: string;
  note: string | null;
  spent_at: string; // YYYY-MM-DD or ISO timestamp
}

export interface MemberWithProfile {
  userId: string;
  role: GoalMemberRole;
  fullName: string;
  avatarUrl: string | null;
  nickname: string | null;
  bio: string | null;
  verifiedTotal: number;
}

export const ROLE_LABELS: Record<GoalMemberRole, string> = {
  OWNER: "Trưởng quỹ",
  TREASURER: "Thủ quỹ",
  MEMBER: "Thành viên",
  VIEWER: "Chỉ xem",
};

export const LEDGER_TYPE_LABELS: Record<LedgerEntryType, string> = {
  DEPOSIT: "Đóng góp",
  INTEREST: "Tiền lãi",
  WITHDRAWAL: "Rút tiền",
  ADJUSTMENT: "Điều chỉnh",
};

export const ENTRY_TYPE_LABELS: Record<EntryType, string> = {
  CONTRIBUTION: "Đóng góp",
  INTEREST: "Lãi tiết kiệm",
  EXPENSE: "Giải ngân",
};

export const LEDGER_STATUS_LABELS: Record<LedgerEntryStatus, string> = {
  PENDING: "Chờ xác nhận",
  VERIFIED: "Đã xác nhận",
  REJECTED: "Đã từ chối",
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Ăn uống",
  "Di chuyển",
  "Sinh hoạt",
  "Khác",
];
