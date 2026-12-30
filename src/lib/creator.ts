export const CREATOR = {
  name: "Bành Quang Huy",
  shortName: "Quang Huy",
  initials: "QH",
  role: "Người sáng lập & Phát triển CoNest",
  subtitle: "Sinh viên CNTT năm 3 · Trường ĐH Nông Lâm TP.HCM",
  avatar: "/creator.jpg",
  bio: "CoNest bắt đầu từ câu chuyện thật của gia đình mình: 3 chị em cùng tích lũy xây nhà cho ba mẹ và cần một cuốn sổ quỹ minh bạch, dễ dùng trên điện thoại. Mình xây dựng CoNest miễn phí để bất kỳ gia đình nào cũng có thể đồng hành chạm tới ước mơ.",
  appVersion: "v1.4",
  siteUrl: "https://gopchung.vercel.app",
  socials: {
    github: "https://github.com/banhquanghuy11-maker",
    email: "banhquanghuy11@gmail.com",
    linkedin: "",
    threads: "",
    facebook: "",
    portfolio: "",
  },
} as const;

export const CREATOR_CHANGELOG = [
  {
    version: "v1.0",
    title: "Nền móng quỹ gia đình",
    summary:
      "Tạo quỹ chung, theo dõi đóng góp minh bạch từng người và hạn mức chi tiêu hằng ngày riêng tư.",
  },
  {
    version: "v1.2",
    title: "Tiện dụng & Giàu cảm xúc",
    summary:
      "Tự tạo mã VietQR miễn phí, đăng nhập Google, khôi phục mật khẩu, link mời 1 chạm qua Zalo và ảnh bìa ước mơ.",
  },
  {
    version: "v1.3",
    title: "Dấu ấn cá nhân & Gắn kết",
    summary:
      "Hồ sơ thành viên đầy đủ, tải ảnh đại diện, huy hiệu cột mốc và thả cảm xúc động viên cho từng khoản góp.",
  },
  {
    version: "v1.4",
    title: "Trọn vẹn chuẩn ứng dụng thật",
    summary:
      "Lãi tiết kiệm & giải ngân, cột mốc pháo hoa, thẻ ảnh báo cáo Zalo, Dark Mode, chế độ ẩn tiền, hướng dẫn PWA và Web Push.",
  },
] as const;

export const CREATOR_TECH_STACK = [
  "Next.js",
  "TypeScript",
  "Tailwind CSS",
  "Supabase",
  "Vercel",
  "PWA / Web Push",
] as const;
