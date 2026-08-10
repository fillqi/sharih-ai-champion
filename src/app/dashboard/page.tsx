"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";
import { Card } from "@/components/ui/card";
import { CheckCircle2, Database, LoaderCircle, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

type ProcessingStatus = "uploading" | "extracting" | "splitting" | "processing" | "partial_ready" | "complete" | "failed";

interface ChapterSummary {
  id: string;
  title: string;
  subjectName: string;
  originalFileName: string;
  totalLessons: number;
  processingStatus: ProcessingStatus;
}

const READY_STATUSES: ProcessingStatus[] = ["partial_ready", "complete"];
const ACTIVE_STATUSES: ProcessingStatus[] = ["uploading", "extracting", "splitting", "processing"];

function getStatus(status: ProcessingStatus) {
  if (status === "complete") return { label: "جاهز", className: "bg-emerald-50 text-emerald-700" };
  if (status === "partial_ready") return { label: "جاهز جزئيًا", className: "bg-blue-50 text-blue-700" };
  if (status === "failed") return { label: "تعذرت المعالجة", className: "bg-rose-50 text-rose-700" };
  return { label: "قيد المعالجة", className: "bg-amber-50 text-amber-700" };
}

export default function DashboardPage() {
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let refreshTimer: number | undefined;

    const loadChapters = async () => {
      try {
        const response = await fetch("/api/chapters", { cache: "no-store" });
        if (!response.ok) throw new Error("Unable to load chapters");
        const data = await response.json() as ChapterSummary[];
        if (cancelled) return;
        setChapters(data);
        setLoadError(false);
        if (data.some((chapter) => ACTIVE_STATUSES.includes(chapter.processingStatus))) {
          refreshTimer = window.setTimeout(loadChapters, 4000);
        }
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadChapters();
    return () => {
      cancelled = true;
      if (refreshTimer) window.clearTimeout(refreshTimer);
    };
  }, []);

  const stats = useMemo(() => [
    { label: "ملفات مرفوعة", value: chapters.length, icon: Database, color: "text-blue-500", bg: "bg-blue-50" },
    { label: "ملفات جاهزة", value: chapters.filter((chapter) => READY_STATUSES.includes(chapter.processingStatus)).length, icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-50" },
    { label: "قيد المعالجة", value: chapters.filter((chapter) => ACTIVE_STATUSES.includes(chapter.processingStatus)).length, icon: LoaderCircle, color: "text-amber-500", bg: "bg-amber-50" },
  ], [chapters]);

  return (
    <div className="flex flex-col gap-10">
      <FadeIn className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-1">يا هلا! 👋</h1>
          <p className="text-slate-500">ارفع PDF أو تسجيل محاضرة لتبدأ تجربة الشرح والمراجعة.</p>
        </div>
        <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-full font-medium shadow-sm border border-blue-100">
          <Database className="w-5 h-5" />
          <span>الأرقام من بياناتك المحلية الفعلية</span>
        </div>
      </FadeIn>

      <StaggerContainer className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat) => (
          <StaggerItem key={stat.label}>
            <Card className="p-6 flex items-center justify-between border border-border shadow-sm hover:shadow-md transition-shadow">
              <div>
                <p className="text-slate-500 text-sm font-medium mb-1">{stat.label}</p>
                <h3 className="text-3xl font-bold text-slate-900">{isLoading ? "…" : stat.value}</h3>
              </div>
              <div className={cn("w-12 h-12 rounded-[10px] flex items-center justify-center", stat.bg)}>
                <stat.icon className={cn("w-6 h-6", stat.color, stat.label === "قيد المعالجة" && stat.value > 0 && "animate-spin")} />
              </div>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>

      <FadeIn delay={0.2}>
        <h2 className="text-xl font-bold text-slate-900 mb-2">ملفاتك المحفوظة محليًا</h2>
        <p className="text-sm text-slate-500 mb-6">لا تُعرض هنا مواد أو نسب إنجاز تجريبية.</p>

        {loadError ? (
          <div className="py-10 text-center text-rose-600">تعذر تحميل الملفات من الخادم المحلي.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {!isLoading && chapters.map((chapter) => {
              const status = getStatus(chapter.processingStatus);
              return (
                <Link key={chapter.id} href={`/dashboard/learning-path/${chapter.id}`} className="group">
                  <Card className="h-full p-6 border-border shadow-sm hover:shadow-md transition-all hover:-translate-y-1 duration-300">
                    <div className="flex flex-col h-full justify-between gap-6">
                      <div>
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <h3 className="font-bold text-lg text-slate-900 leading-tight group-hover:text-primary transition-colors">{chapter.subjectName || "مادة بدون اسم"}</h3>
                          <span className={cn("shrink-0 rounded-full px-2 py-1 text-xs font-bold", status.className)}>{status.label}</span>
                        </div>
                        <p className="text-sm text-slate-500">{chapter.title || chapter.originalFileName}</p>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                        <span>الدروس المنشأة فعليًا</span>
                        <span className="font-bold text-slate-700">{chapter.totalLessons}</span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}

            {!isLoading && chapters.length === 0 && (
              <div className="col-span-full py-8 text-center text-slate-400 text-sm">لا توجد ملفات محفوظة حتى الآن.</div>
            )}

            <Link href="/dashboard/upload">
              <Card className="h-full min-h-[220px] p-6 border-2 border-dashed border-slate-300 bg-transparent hover:border-primary/50 hover:bg-primary/[0.02] shadow-none flex flex-col items-center justify-center gap-4 transition-all hover:scale-[1.02]">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                  <Plus className="w-6 h-6" />
                </div>
                <div className="text-center">
                  <h3 className="font-bold text-slate-700 mb-1">ارفع ملفًا جديدًا</h3>
                  <p className="text-sm text-slate-500">ابدأ بملف أو تسجيل من مادّتك.</p>
                </div>
              </Card>
            </Link>
          </div>
        )}
      </FadeIn>
    </div>
  );
}
