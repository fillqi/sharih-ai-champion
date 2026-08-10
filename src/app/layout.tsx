import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  weight: ["300", "400", "500", "600", "700"],
  subsets: ["arabic", "latin"],
  display: "swap",
  variable: "--font-ibm-plex-sans-arabic",
  fallback: ["Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "شارح | رفيق دراسي عربي متكيّف",
  description: "حوّل PDF أو تسجيل محاضرة إلى شرح موثق واختبار يتكيّف مع فجواتك باستخدام Gemini.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${ibmPlexSansArabic.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans bg-white text-slate-900 pointer-events-auto">
        {children}
      </body>
    </html>
  );
}
