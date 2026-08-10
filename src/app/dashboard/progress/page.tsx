"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Brain, CheckCircle2, ClipboardCheck, Info, Target } from "lucide-react";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface ProgressData {
  attemptCount: number;
  completedAttemptCount: number;
  averageScore: number;
  masteredConceptCount: number;
  weakConceptCount: number;
  mastery: Array<{ concept: string; score: number }>;
  lastAttemptAt: number | null;
}

const EMPTY_PROGRESS: ProgressData = {
  attemptCount: 0,
  completedAttemptCount: 0,
  averageScore: 0,
  masteredConceptCount: 0,
  weakConceptCount: 0,
  mastery: [],
  lastAttemptAt: null,
};

export default function ProgressPage() {
  const [data, setData] = useState<ProgressData>(EMPTY_PROGRESS);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const visitorId = window.localStorage.getItem("sharih-visitor-id");
    if (!visitorId) {
      const timeout = window.setTimeout(() => setIsLoading(false), 0);
      return () => window.clearTimeout(timeout);
    }

    fetch(`/api/progress?visitorId=${encodeURIComponent(visitorId)}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load progress");
        return response.json() as Promise<ProgressData>;
      })
      .then(setData)
      .catch(() => setLoadError(true))
      .finally(() => setIsLoading(false));
  }, []);

  const metrics = [
    { label: "محاولات فعلية", value: data.attemptCount, suffix: "", icon: ClipboardCheck, color: "text-primary", bg: "bg-primary/10" },
    { label: "اختبارات مكتملة", value: data.completedAttemptCount, suffix: "", icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
    { label: "متوسط الدقة", value: data.averageScore, suffix: "%", icon: Target, color: "text-amber-600", bg: "bg-amber-50" },
    { label: "فجوات تحتاج مراجعة", value: data.weakConceptCount, suffix: "", icon: Brain, color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <div className="flex flex-col gap-8 pb-10">
      <FadeIn className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 mb-2">خريطة تقدمك</h1>
          <p className="text-slate-500">كل رقم هنا مبني على إجاباتك وثقتك الفعلية، بدون بيانات تجريبية.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700">
          <Info className="h-4 w-4" />
          {data.attemptCount > 0 ? "بيانات محفوظة محليًا" : "أكمل اختبارًا لتظهر الخريطة"}
        </div>
      </FadeIn>

      <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {metrics.map((metric) => (
          <StaggerItem key={metric.label}>
            <Card className="p-5 border-border shadow-sm h-full">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-slate-700 text-sm font-bold mb-2">{metric.label}</p>
                  <p className="text-3xl font-black text-slate-900" dir="ltr">
                    {isLoading ? "…" : `${metric.value}${metric.suffix}`}
                  </p>
                </div>
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0", metric.bg)}>
                  <metric.icon className={cn("w-6 h-6", metric.color)} />
                </div>
              </div>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <FadeIn delay={0.2} className="lg:col-span-2">
          <Card className="p-6 border-border shadow-sm h-full">
            <h2 className="font-bold text-xl text-slate-900 mb-2">إتقان المفاهيم</h2>
            <p className="text-sm text-slate-500 mb-7">درجة الإتقان تراعي صحة الإجابة وهل كنت متأكدًا أو مترددًا أو تخمّن.</p>

            {loadError ? (
              <p className="rounded-xl bg-red-50 p-4 text-sm font-bold text-red-700">تعذر تحميل بيانات التقدم.</p>
            ) : data.mastery.length > 0 ? (
              <div className="space-y-5">
                {data.mastery.map((item) => (
                  <div key={item.concept}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm font-bold text-slate-700">
                      <span>{item.concept}</span>
                      <span dir="ltr">{item.score}%</span>
                    </div>
                    <Progress value={item.score} className="h-2 bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center text-slate-500">
                لا توجد محاولات بعد. أول اختبار سيبني الخريطة هنا مباشرة.
              </div>
            )}
          </Card>
        </FadeIn>

        <FadeIn delay={0.3}>
          <Card className="p-6 border-border shadow-sm h-full flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-500 flex items-center justify-center mb-5">
              <Brain className="w-8 h-8" />
            </div>
            <h2 className="font-bold text-xl text-slate-900 mb-2">خطوتك التالية</h2>
            <p className="text-sm leading-6 text-slate-500 mb-6">
              {data.weakConceptCount > 0
                ? `عندك ${data.weakConceptCount} مفهوم يحتاج مراجعة؛ ارجع للدرس وخل شارح يعالجه معك.`
                : "ابدأ بمادة ثم أكمل اختبارًا عشان نحدد لك الأولوية."}
            </p>
            <Link href="/dashboard/subjects" className="w-full">
              <Button className="w-full">اذهب إلى موادك</Button>
            </Link>
          </Card>
        </FadeIn>
      </div>
    </div>
  );
}
