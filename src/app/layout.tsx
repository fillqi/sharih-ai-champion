import type { Metadata } from "next";

import "@fontsource-variable/alexandria/wght.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "شارح | من المادة إلى فهمٍ يبقى",
  description: "حوّل ملفاتك ومحاضراتك إلى شرح موثّق ومسار دراسي عربي يتكيّف مع فهمك.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background font-sans text-foreground pointer-events-auto">
        {children}
      </body>
    </html>
  );
}
