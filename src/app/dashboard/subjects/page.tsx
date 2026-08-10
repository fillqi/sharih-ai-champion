"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, BookOpen, CheckCircle2, Clock3, FileText, LoaderCircle, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";

type ProcessingStatus = "uploading" | "extracting" | "splitting" | "processing" | "partial_ready" | "complete" | "failed";
type Filter = "all" | "ready" | "processing";

interface ChapterSummary {
  id: string;
  title: string;
  subjectName: string;
  originalFileName: string;
  totalLessons: number;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  createdAt: number;
}

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "الكل" },
  { id: "ready", label: "جاهزة" },
  { id: "processing", label: "قيد المعالجة" },
];

const READY_STATUSES: ProcessingStatus[] = ["partial_ready", "complete"];
const PROCESSING_STATUSES: ProcessingStatus[] = ["uploading", "extracting", "splitting", "processing"];

function getStatus(status: ProcessingStatus) {
  if (status === "complete") return { label: "جاهز", className: "bg-emerald-50 text-emerald-700", icon: CheckCircle2 };
  if (status === "partial_ready") return { label: "جاهز جزئيًا", className: "bg-blue-50 text-blue-700", icon: Clock3 };
  if (status === "failed") return { label: "تعذرت المعالجة", className: "bg-rose-50 text-rose-700", icon: AlertCircle };
  return { label: "قيد المعالجة", className: "bg-amber-50 text-amber-700", icon: LoaderCircle };
}

export default function SubjectsPage() {
  const [chapters, setChapters] = useState<ChapterSummary[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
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
        if (data.some((chapter) => PROCESSING_STATUSES.includes(chapter.processingStatus))) {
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

  const filteredSubjects = useMemo(() => chapters.filter((chapter) => {
    const query = search.trim();
    const matchesSearch = !query || [chapter.subjectName, chapter.title, chapter.originalFileName]
      .some((value) => value?.includes(query));
    const matchesFilter = filter === "all"
      || (filter === "ready" && READY_STATUSES.includes(chapter.processingStatus))
      || (filter === "processing" && PROCESSING_STATUSES.includes(chapter.processingStatus));
    return matchesSearch && matchesFilter;
  }), [chapters, filter, search]);

  return (
    <div className="flex flex-col gap-8">
      <FadeIn className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">ملفاتك الدراسية</h1>
          <p className="text-slate-500">هذه القائمة تأتي من الملفات المرفوعة فعليًا وتبقى محفوظة محليًا بعد إعادة تشغيل الخادم.</p>
        </div>

        <Link href="/dashboard/upload">
          <Button className="gap-2 shadow-sm shrink-0">
            <Plus className="w-4 h-4" /> ارفع ملفًا جديدًا
          </Button>
        </Link>
      </FadeIn>

      <FadeIn delay={0.1} className="flex flex-col md:flex-row items-center gap-4 bg-white p-4 rounded-[12px] border border-border shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <Input
            placeholder="ابحث باسم المادة أو الملف..."
            className="pl-4 pr-10 h-12 bg-slate-50 border-slate-200 w-full"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="flex bg-slate-100 p-1 rounded-[8px] w-full md:w-auto shrink-0">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              onClick={() => setFilter(item.id)}
              className={cn(
                "flex-1 md:flex-none px-6 py-2 rounded-[6px] text-sm font-bold transition-all",
                filter === item.id ? "bg-white text-primary shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </FadeIn>

      {isLoading ? (
        <FadeIn className="py-14 flex items-center justify-center gap-3 text-slate-500">
          <LoaderCircle className="w-5 h-5 animate-spin" /> جاري تحميل ملفات الجلسة...
        </FadeIn>
      ) : loadError ? (
        <FadeIn className="py-14 text-center text-rose-600">تعذر تحميل الملفات من الخادم المحلي.</FadeIn>
      ) : (
        <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSubjects.length > 0 ? filteredSubjects.map((chapter) => {
            const status = getStatus(chapter.processingStatus);
            const StatusIcon = status.icon;
            const canOpen = READY_STATUSES.includes(chapter.processingStatus);

            return (
              <StaggerItem key={chapter.id}>
                <Card className="h-full border-border shadow-sm hover:shadow-md transition-all hover:-translate-y-1 flex flex-col overflow-hidden">
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-start gap-4 mb-5">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                        <BookOpen className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-lg text-slate-900 leading-tight mb-2 truncate">{chapter.subjectName || "مادة بدون اسم"}</h3>
                        <div className={cn("inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-1 rounded-full", status.className)}>
                          <StatusIcon className={cn("w-3.5 h-3.5", PROCESSING_STATUSES.includes(chapter.processingStatus) && "animate-spin")} />
                          {status.label}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#F8FAFB] border border-slate-200 rounded-[8px] p-4 mt-auto space-y-2">
                      <p className="text-sm font-semibold text-slate-800 truncate">{chapter.title || "فصل بدون عنوان"}</p>
                      <p className="text-xs text-slate-500 truncate flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> {chapter.originalFileName}</p>
                      <p className="text-xs text-slate-500">عدد الدروس المنشأة: {chapter.totalLessons}</p>
                    </div>
                  </div>

                  <div className="p-4 border-t border-border bg-slate-50">
                    {canOpen ? (
                      <Link href={`/dashboard/learning-path/${chapter.id}`} className="block w-full">
                        <Button className="w-full gap-2 shadow-sm">
                          <BookOpen className="w-4 h-4" /> افتح مسار الدرس
                        </Button>
                      </Link>
                    ) : (
                      <Button disabled variant="outline" className="w-full gap-2 bg-white">
                        <Clock3 className="w-4 h-4" /> {chapter.processingStatus === "failed" ? "أعد الرفع للمحاولة" : "انتظر اكتمال المعالجة"}
                      </Button>
                    )}
                  </div>
                </Card>
              </StaggerItem>
            );
          }) : (
            <FadeIn className="col-span-full py-12 text-center flex flex-col items-center">
              <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center text-slate-300 mb-4">
                <BookOpen className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-bold text-slate-700">لا توجد ملفات مطابقة</h3>
              <p className="text-slate-500">غيّر البحث أو ارفع PDF أو تسجيلًا لبدء تجربة حقيقية.</p>
            </FadeIn>
          )}
        </StaggerContainer>
      )}
    </div>
  );
}
