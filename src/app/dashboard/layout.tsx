import { Sidebar } from "@/components/layout/Sidebar";
import Link from "next/link";
import { BookOpen, Home, TrendingUp, UploadCloud } from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-white h-screen overflow-hidden">
      {/* Mobile Header (visible only on small screens) */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 border-b border-border bg-white z-20 flex items-center justify-between px-4">
        <Link href="/" className="text-xl font-bold text-primary">شارح</Link>
        <Link href="/dashboard/upload" className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-bold text-white">
          <UploadCloud className="h-4 w-4" /> ارفع مصدرًا
        </Link>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 grid h-16 grid-cols-4 border-t border-border bg-white shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        {[
          { href: "/dashboard", label: "الرئيسية", icon: Home },
          { href: "/dashboard/subjects", label: "موادي", icon: BookOpen },
          { href: "/dashboard/progress", label: "تقدمي", icon: TrendingUp },
          { href: "/dashboard/upload", label: "رفع", icon: UploadCloud },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-slate-600 hover:text-primary">
            <item.icon className="h-5 w-5" /> {item.label}
          </Link>
        ))}
      </nav>

      <Sidebar className="hidden md:flex shrink-0 z-10" />
      <main className="flex-1 w-full flex flex-col min-h-0 bg-white md:pt-0 pt-16 overflow-y-auto">
        <div className="max-w-[1280px] w-full mx-auto px-6 md:px-12 py-8 md:py-12 pb-24">
          {children}
        </div>
      </main>
    </div>
  );
}
