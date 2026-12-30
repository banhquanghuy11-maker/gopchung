# GopChung — Đặc tả kỹ thuật (v1.0 MVP)

## 1. Mục tiêu sản phẩm
Web App (PWA-ready, tiếng Việt, Mobile-first) giúp gia đình/nhóm bạn lập kế hoạch tích lũy mục tiêu lớn (xây nhà, mua đất, mua xe) theo nhiều giai đoạn thu nhập và quy đổi ngược ra hạn mức chi tiêu hằng ngày riêng tư cho từng thành viên.

## 2. Tech Stack bắt buộc
- Framework: Next.js (App Router, TypeScript strict mode)
- Styling & UI: Tailwind CSS + shadcn/ui + lucide-react
- Charts: Recharts
- Validation: Zod
- Backend/DB/Auth: Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- Unit Testing: Vitest
- Tiền tệ: VND, số nguyên (integer), hiển thị format `1.000.000 ₫` (vi-VN).

## 3. Công thức Financial Engine (`src/lib/finance/`)
Mọi tính toán phải là pure functions (không phụ thuộc React/DB) và đạt 100% unit test coverage.

### A. Giả lập lộ trình mục tiêu (`simulateGoal.ts`)
Input:
- `targetAmount`: số tiền mục tiêu hiện tại (VND)
- `initialBalance`: số dư hiện có (VND, mặc định 0)
- `annualInflationRate`: % lạm phát/tăng giá xây dựng mỗi năm (VD: 5.0)
- `annualYieldRate`: % lãi suất tiết kiệm/đầu tư mỗi năm (VD: 5.5)
- `startDate`: YYYY-MM-DD
- `members`: danh sách thành viên, mỗi người gồm `name` và mảng `phases` (`startMonth`, `endMonth | null`, `monthlyAmount`)
- `maxMonths`: mặc định 360 (30 năm)

Thuật toán lặp từng tháng `m = 1..maxMonths`:
1. Tính tổng góp tháng `m`: `monthlyContribution = sum(monthlyAmount)` của tất cả phase thỏa mãn `startMonth <= m && (endMonth === null || m <= endMonth)`.
2. Tính lãi tháng: `monthlyInterest = Math.round(balance * (annualYieldRate / 100 / 12))`.
3. Cập nhật số dư: `balance = balance + monthlyInterest + monthlyContribution`.
4. Tính mục tiêu đã điều chỉnh lạm phát: `adjustedTarget = Math.round(targetAmount * Math.pow(1 + annualInflationRate / 100 / 12, m))`.
5. Ghi nhận snapshot từng tháng (month, dateLabel, totalPrincipal, totalInterest, balance, adjustedTarget, monthlyContribution).
6. Dừng khi `balance >= adjustedTarget` (đạt mục tiêu) hoặc hết `maxMonths` (không khả thi).

Output:
- `achievable`: boolean
- `monthsToGoal`: number | null
- `projectedCompletionDate`: string | null
- `finalBalance`: number
- `finalAdjustedTarget`: number
- `totalPrincipal`: number
- `totalInterest`: number
- `timeline`: mảng dữ liệu theo tháng để vẽ biểu đồ Recharts.

### B. Hạn mức chi tiêu hằng ngày (`calculateDailyBudget.ts`)
Input:
- `monthlyIncome`: thu nhập tháng (VND)
- `fixedExpenses`: chi phí cố định (trọ, điện, nước, học phí...)
- `goalCommitments`: tổng cam kết góp quỹ tháng này
- `spentThisMonth`: tổng đã chi tiêu hằng ngày tính đến hiện tại trong tháng
- `today`: Date

Công thức:
- `disposableMonthly = monthlyIncome - fixedExpenses - goalCommitments`
- `remainingForMonth = disposableMonthly - spentThisMonth`
- `daysInMonth`: tổng số ngày trong tháng của `today`
- `remainingDays`: `daysInMonth - today.getDate() + 1` (tính cả hôm nay)
- `dailySafeLimit = Math.floor(remainingForMonth / remainingDays)`
- `baselineDailyLimit = Math.floor(disposableMonthly / daysInMonth)`
- `status`: `'SAFE'` nếu `dailySafeLimit >= baselineDailyLimit * 0.8`, `'WARNING'` nếu `> 0`, `'OVER_BUDGET'` nếu `<= 0`.

## 4. Nguyên tắc UX & Bảo mật
- Giao diện tiếng Việt tự nhiên, rõ số tiền, hỗ trợ nhập nhanh theo đơn vị triệu/nghìn hoặc format tự động dấu chấm ngăn cách.
- Không bao giờ để lộ `personal_budgets` hay `daily_expenses` sang UI chia sẻ của nhóm.
- Trang chủ (`/`) cho phép dùng ngay **Bộ giả lập lộ trình** mà không cần đăng nhập (có sẵn mẫu ví dụ "3 chị em xây nhà 1,1 tỷ cho ba mẹ" để người dùng bấm thử 1 chạm).