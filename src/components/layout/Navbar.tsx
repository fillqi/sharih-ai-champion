import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Navbar({ className }: { className?: string }) {
  return (
    <header className={cn("absolute inset-x-0 top-0 z-30", className)}>
      <nav className="mx-auto flex h-24 w-full max-w-[1590px] items-center justify-between gap-6 px-4 min-[600px]:px-8 min-[1200px]:px-12">
        <Link href="/" className="font-display text-4xl font-black leading-none text-foreground">شارح</Link>
        <div className="hidden items-center gap-8 text-sm font-semibold text-muted-foreground min-[700px]:flex">
          <Link href="#how" className="transition-colors hover:text-foreground">كيف يعمل</Link>
          <Link href="#features" className="transition-colors hover:text-foreground">المميزات</Link>
          <Link href="#benefits" className="transition-colors hover:text-foreground">رحلتك</Link>
        </div>
        <Link href="/dashboard/upload" className={buttonVariants({ size: "lg" })}>ابدأ الآن</Link>
      </nav>
    </header>
  );
}
