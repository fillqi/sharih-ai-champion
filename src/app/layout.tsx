import type { Metadata } from "next";
import "./globals.css";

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
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col font-sans bg-white text-slate-900 pointer-events-auto">
        {children}
      </body>
    </html>
  );
}
