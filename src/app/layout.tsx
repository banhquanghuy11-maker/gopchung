import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/toast-provider";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "GopChung — Quỹ Gia Đình",
    template: "%s | GopChung",
  },
  description:
    "Cả nhà cùng góp tiền xây nhà, mua đất, mua xe rõ ràng từng người và theo dõi tiền tiêu mỗi ngày.",
  applicationName: "GopChung",
  keywords: [
    "quỹ gia đình",
    "tiết kiệm chung",
    "quản lý chi tiêu hằng ngày",
    "GopChung",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: "/",
    siteName: "GopChung — Quỹ Gia Đình",
    title: "GopChung — Cả nhà cùng góp, rõ ràng từng đồng",
    description:
      "Ghi lại mỗi lần đóng góp, xem rõ ai đã góp bao nhiêu và biết hôm nay mình được tiêu bao nhiêu mỗi ngày.",
    images: [
      {
        url: "/icons/og-image.png",
        width: 1200,
        height: 630,
        alt: "GopChung — Quỹ Gia Đình",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GopChung — Cả nhà cùng góp, rõ ràng từng đồng",
    description:
      "Cả nhà cùng góp tiền rõ ràng từng người, dễ dùng trên điện thoại.",
    images: ["/icons/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    title: "GopChung",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans overflow-x-hidden">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
