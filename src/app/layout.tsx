import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Fraunces, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/toast-provider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { PrivacyProvider } from "@/components/PrivacyProvider";
import { GuideProvider } from "@/components/GuideProvider";
import { CREATOR } from "@/lib/creator";
import "./globals.css";

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('conest-theme');var isDark=t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(isDark){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';}}catch(e){}})();`;

const SOFTWARE_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "CoNest",
  url: CREATOR.siteUrl,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web, iOS, Android",
  description:
    "Ứng dụng theo dõi quỹ mục tiêu chung minh bạch cho gia đình, hỗ trợ VietQR miễn phí và quản lý hạn mức chi tiêu hằng ngày riêng tư.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "VND",
  },
  author: {
    "@type": "Person",
    name: CREATOR.name,
    url: CREATOR.socials.github,
  },
});

const fraunces = Fraunces({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
});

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
    default: "CoNest — Quỹ mục tiêu chung cho gia đình",
    template: "%s | CoNest",
  },
  description:
    "CoNest giúp gia đình, anh chị em và ba mẹ cùng góp tiền xây nhà, mua đất, mua xe rõ ràng từng người và theo dõi tiền tiêu mỗi ngày.",
  applicationName: "CoNest",
  authors: [{ name: CREATOR.name, url: CREATOR.socials.github }],
  creator: CREATOR.name,
  publisher: CREATOR.name,
  keywords: [
    "CoNest",
    "quỹ gia đình",
    "tiết kiệm chung",
    "quản lý chi tiêu hằng ngày",
    "VietQR",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: "/",
    siteName: "CoNest — Quỹ mục tiêu chung cho gia đình",
    title: "CoNest — Quỹ mục tiêu chung cho gia đình",
    description:
      "Sổ theo dõi minh bạch: tiền thật chuyển thẳng vào tài khoản gia đình tự giữ, rõ ràng từng người đóng góp.",
    images: [
      {
        url: "/icons/og-image.png",
        width: 1200,
        height: 630,
        alt: "CoNest — Quỹ mục tiêu chung cho gia đình",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CoNest — Quỹ mục tiêu chung cho gia đình",
    description:
      "Cả nhà cùng góp tiền rõ ràng từng người, hỗ trợ tạo mã VietQR miễn phí.",
    images: ["/icons/og-image.png"],
  },
  appleWebApp: {
    capable: true,
    title: "CoNest",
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F4" },
    { media: "(prefers-color-scheme: dark)", color: "#111110" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${fraunces.variable} ${beVietnamPro.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: SOFTWARE_JSON_LD }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans overflow-x-clip transition-colors duration-200">
        <ThemeProvider>
          <PrivacyProvider>
            <ToastProvider>
              <GuideProvider>{children}</GuideProvider>
            </ToastProvider>
          </PrivacyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
