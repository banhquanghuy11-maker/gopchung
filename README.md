# CoNest — Quỹ mục tiêu chung cho gia đình

Ứng dụng web (PWA, Mobile-first, tiếng Việt) giúp gia đình, anh chị em và ba mẹ cùng góp tiền xây nhà, mua đất, mua xe rõ ràng từng người — kèm mã **VietQR** miễn phí và theo dõi tiền tiêu mỗi ngày hoàn toàn riêng tư.

> **Minh bạch:** CoNest là sổ theo dõi minh bạch — tiền thật chuyển thẳng vào tài khoản ngân hàng do gia đình tự giữ, ứng dụng không giữ tiền hộ.

## Tính năng chính

- **Tính nhanh 10 giây (`/`)**: Không cần đăng nhập. Nhập mục tiêu, số người cùng góp và tổng tiền góp mỗi tháng để biết mất bao lâu đạt mục tiêu và mỗi người để dành bao nhiêu mỗi ngày.
- **Quỹ gia đình (`/dashboard`)**: Tạo quỹ mới chỉ với 3 thông tin (kèm tùy chọn gắn tài khoản ngân hàng giữ quỹ) hoặc tham gia nhanh bằng mã mời (`join_goal_by_code`).
- **Minh bạch từng thành viên (`/goals/[id]`)**:
  - Tiến độ đã xác nhận / mục tiêu và ước tính thời gian hoàn thành.
  - Thẻ **Tài khoản giữ quỹ gia đình** hỗ trợ tạo mã **VietQR miễn phí** (`img.vietqr.io`) tự điền sẵn số tiền và nội dung chuyển khoản khi thành viên góp quỹ.
  - Thẻ từng người: tổng tiền đã góp, mức góp dự kiến mỗi tháng, tỷ trọng và hộp lịch sử đóng góp riêng khi bấm vào tên.
  - Ghi nhận đóng góp theo luồng 3 bước kèm ảnh chuyển khoản (lưu riêng tư trong bucket `receipts`, xem bằng Signed URL 60 giây).
  - Xuất lịch sử đóng góp ra file **Excel (`.csv`)** chuẩn UTF-8 BOM (`conest-{slug-ten-quy}-{YYYY-MM-DD}.csv`).
  - Trưởng quỹ / Thủ quỹ xác nhận hoặc từ chối 1 chạm; Trưởng quỹ phân quyền thành viên (Trưởng quỹ / Thủ quỹ / Thành viên / Chỉ xem).
- **Chi tiêu của tôi (`/budget`)**: Riêng tư tuyệt đối (chỉ chủ tài khoản xem được). Tự động trừ mức góp quỹ tháng này để hiển thị **"Hôm nay bạn được tiêu bao nhiêu"**, kèm ghi nhanh khoản tiêu trong ngày.
- **Sẵn sàng PWA & Keep-Alive**: Ghim lên màn hình chính iPhone / Android, hiển thị thẻ xem trước đẹp trên Zalo / Facebook, kèm API `/api/health` và lịch GitHub Actions giữ Supabase luôn hoạt động.

## Công nghệ sử dụng

- Next.js (App Router, TypeScript strict, Tailwind CSS v4)
- Supabase (Auth, Postgres + RLS, Storage private)
- VietQR (`img.vietqr.io`), Zod, Vitest, Docker, GitHub Actions

## Cài đặt & chạy trên máy (Local)

1. Cài dependencies:

```bash
npm ci
```

2. Tạo file `.env.local` từ mẫu và điền thông tin dự án Supabase:

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
# hoặc NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

3. Khởi động dev server:

```bash
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`.

## Kiểm tra chất lượng

```bash
npm run lint
npx vitest run
npm run build
```

## Chạy bằng Docker (Production)

Đảm bảo `.env.local` đã có thông tin Supabase (các biến `NEXT_PUBLIC_*` được nhúng lúc build):

```bash
docker compose up --build -d
```

Ứng dụng sẽ chạy ở cổng `3000`. Dừng bằng `docker compose down`.

## Triển khai lên Vercel

1. Đẩy mã nguồn lên GitHub (`.github/workflows/ci.yml` tự động chạy lint, test và build khi push/PR vào `main`).
2. Import repo vào Vercel và khai báo `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (hoặc `NEXT_PUBLIC_SUPABASE_ANON_KEY`) và `NEXT_PUBLIC_SITE_URL`.
3. Deploy và kiểm tra đăng nhập, tạo quỹ, tạo mã VietQR và tải ảnh biên lai.
