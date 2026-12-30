# GopChung — Quỹ Gia Đình

Ứng dụng web (PWA, Mobile-first, tiếng Việt) giúp gia đình, anh chị em và ba mẹ cùng góp tiền xây nhà, mua đất, mua xe rõ ràng từng người — kèm theo dõi tiền tiêu mỗi ngày hoàn toàn riêng tư.

## Tính năng chính

- **Tính nhanh 10 giây (`/`)**: Không cần đăng nhập. Nhập mục tiêu, số người cùng góp và tổng tiền góp mỗi tháng để biết mất bao lâu đạt mục tiêu và mỗi người để dành bao nhiêu mỗi ngày.
- **Quỹ gia đình (`/dashboard`)**: Tạo quỹ mới chỉ với 3 thông tin hoặc tham gia nhanh bằng mã mời (`join_goal_by_code`).
- **Minh bạch từng thành viên (`/goals/[id]`)**:
  - Tiến độ đã xác nhận / mục tiêu và ước tính thời gian hoàn thành.
  - Thẻ từng người: tổng tiền đã góp, mức góp dự kiến mỗi tháng, tỷ trọng và hộp lịch sử đóng góp riêng khi bấm vào tên.
  - Ghi nhận đóng góp kèm ảnh chuyển khoản (lưu riêng tư trong bucket `receipts`, xem bằng Signed URL 60 giây).
  - Trưởng quỹ / Thủ quỹ xác nhận hoặc từ chối 1 chạm; Trưởng quỹ phân quyền thành viên (Trưởng quỹ / Thủ quỹ / Thành viên / Chỉ xem).
- **Chi tiêu của tôi (`/budget`)**: Riêng tư tuyệt đối (chỉ chủ tài khoản xem được). Tự động trừ mức góp quỹ tháng này để hiển thị **"Hôm nay bạn được tiêu bao nhiêu"**, kèm ghi nhanh khoản tiêu trong ngày.
- **Sẵn sàng PWA**: Ghim lên màn hình chính iPhone / Android chạy toàn màn hình và hiển thị thẻ xem trước đẹp khi chia sẻ qua Zalo / Facebook.

## Công nghệ sử dụng

- Next.js (App Router, TypeScript strict, Tailwind CSS v4)
- Supabase (Auth, Postgres + RLS, Storage private)
- Zod, Vitest, Docker, GitHub Actions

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

> Trên Vercel, `DOCKER_BUILD` không được bật nên Next.js giữ cấu hình mặc định (tối ưu cho Vercel); khi build trong Docker, `Dockerfile` bật `DOCKER_BUILD=true` để xuất bản `standalone` gọn nhẹ.

## Triển khai lên Vercel

1. Đẩy mã nguồn lên GitHub (workflow `.github/workflows/ci.yml` tự động chạy lint, test và build khi push/PR vào `main`).
2. Import repo vào Vercel và khai báo các biến môi trường `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (hoặc `NEXT_PUBLIC_SUPABASE_ANON_KEY`) và `NEXT_PUBLIC_SITE_URL` (domain thật để link chia sẻ Zalo/Facebook đúng URL ảnh xem trước).
3. Deploy và kiểm tra đăng nhập, tạo quỹ, tải ảnh biên lai.
