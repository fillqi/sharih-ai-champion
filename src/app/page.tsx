import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarClock,
  Check,
  CircleHelp,
  FileText,
  MessageCircle,
  Play,
  Sparkles,
  Target,
  Upload,
} from "lucide-react";

import { Navbar } from "@/components/layout/Navbar";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const journeySteps = [
  { number: "١", title: "ارفع المادة", description: "ملف PDF أو تسجيل محاضرة؛ والبداية من نفس مصدرك.", color: "violet" },
  { number: "٢", title: "نفهمها", description: "نستخرج المفاهيم ونربط بينها في خريطة واضحة.", color: "green" },
  { number: "٣", title: "نكيّفها لك", description: "نبني جلسة تركز على ما تحتاجه الآن، لا على كل شيء.", color: "blue" },
] as const;

const benefits = [
  { icon: FileText, title: "شرح موثّق", description: "كل فكرة مرتبطة بصفحتها أو توقيتها في المادة الأصلية." },
  { icon: Target, title: "اختبار يتكيّف", description: "السؤال التالي يتغير حسب فهمك وثقتك في الإجابة." },
  { icon: CalendarClock, title: "مراجعة في وقتها", description: "نرجعك للمفهوم قبل أن يبهت، لا بعد أن تنساه." },
] as const;

function ProductCanvas() {
  return (
    <div className="relative isolate mx-auto w-full max-w-[680px]">
      <div aria-hidden="true" className="absolute -left-8 top-1/2 -z-10 size-56 -translate-y-1/2 rounded-full bg-secondary min-[600px]:-left-16 min-[600px]:size-80" />
      <Card className="border-0 bg-primary text-primary-foreground">
        <CardHeader className="border-b border-white/20 px-5 pb-5 min-[600px]:px-7">
          <CardTitle className="flex items-center justify-between gap-4 text-xl font-bold min-[600px]:text-2xl">
            <span>مسارك يبدأ من هنا</span>
            <span className="rounded-[12px] border border-white/30 px-3 py-1 text-xs font-semibold">٣ خطوات</span>
          </CardTitle>
          <CardDescription className="text-white/70">رفعنا المادة؛ والآن نبني لك طريقًا واضحًا داخلها.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 px-5 min-[600px]:grid-cols-[0.8fr_1.2fr] min-[600px]:px-7">
          <div className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-white/50 bg-white/8 p-5 text-center">
            <FileText className="size-10" strokeWidth={1.6} />
            <div><p className="font-bold">ملزمة_الفصل_الأول.pdf</p><p className="mt-1 text-xs text-white/60">PDF · ٢٤ صفحة</p></div>
          </div>
          <div className="relative flex flex-col gap-3 before:absolute before:bottom-5 before:right-[19px] before:top-5 before:w-px before:bg-white/30">
            {[["١", "الفهم الأساسي", "الفكرة والمفاهيم"], ["٢", "التطبيق", "مثال وتمرين قصير"], ["٣", "التثبيت", "اختبار ومراجعة"]].map(([number, title, description]) => (
              <div key={number} className="relative flex items-center gap-3 rounded-[16px] border border-white/20 bg-white/8 p-3">
                <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border border-white/50 bg-primary font-bold">{number}</span>
                <span><span className="block font-bold">{title}</span><span className="text-xs text-white/65">{description}</span></span>
              </div>
            ))}
          </div>
        </CardContent>
        <CardFooter className="border-t border-white/20 bg-transparent px-5 py-4 text-xs text-white/70 min-[600px]:px-7">
          <Sparkles className="ms-auto size-4" /><span className="ms-2">المسار يتغير مع تقدمك.</span>
        </CardFooter>
      </Card>
    </div>
  );
}

function JourneyVisual({ index }: { index: number }) {
  if (index === 0) return (
    <Link href="/dashboard/upload" className="group flex min-h-44 flex-col items-center justify-center gap-3 rounded-[24px] border border-dashed border-primary/45 bg-card p-5 text-center transition-colors hover:border-primary hover:bg-primary-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
      <Upload className="size-8 text-primary transition-transform group-hover:-translate-y-1" /><span className="font-bold">اختر ملف PDF</span><span className="text-sm text-muted-foreground">أو سجّل محاضرتك</span>
    </Link>
  );
  if (index === 1) return (
    <div className="relative flex min-h-44 items-center justify-center rounded-[24px] border border-primary-200 bg-primary-50 p-5">
      <span className="flex size-16 items-center justify-center rounded-full bg-primary-600 text-white"><BookOpen className="size-7" /></span>
      {["top-5 right-8", "top-7 left-8", "bottom-5 right-12", "bottom-7 left-12"].map((position) => <span key={position} className={cn("absolute size-5 rounded-full border-4 border-card bg-primary-300", position)} />)}
    </div>
  );
  return (
    <div className="flex min-h-44 flex-col justify-center gap-4 rounded-[24px] border border-border bg-card p-5">
      <div className="flex items-center justify-between gap-4"><span className="font-bold">الأنظمة الخطية</span><span className="text-sm text-primary">٧٢٪</span></div>
      <Progress value={72} aria-valuetext="72%" className="h-2" />
      <div className="flex flex-col gap-2 text-sm text-muted-foreground"><span className="flex items-center gap-2"><Check className="size-4 text-primary-600" /> ملخص المفاهيم</span><span className="flex items-center gap-2"><CircleHelp className="size-4 text-gold-600" /> تمرين يحتاج تركيزك</span></div>
    </div>
  );
}

function LearningInterface() {
  return (
    <Card className="border-0 bg-card text-card-foreground">
      <CardHeader className="border-b border-border px-5 pb-5 min-[600px]:px-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-[14px] bg-secondary text-secondary-foreground"><BookOpen className="size-5" /></span><div><CardTitle className="text-lg font-bold">أساسيات علم النفس المعرفي</CardTitle><CardDescription>الفصل الثالث · الذاكرة والانتباه</CardDescription></div></div>
          <span className="hidden text-xs text-muted-foreground min-[600px]:block">المصدر: صفحة ١٢</span>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4 px-5 min-[720px]:grid-cols-[1.15fr_0.85fr] min-[600px]:px-6">
        <div className="rounded-[20px] bg-elevated p-5">
          <div className="mb-4 flex items-center justify-between gap-3"><span className="font-bold">سؤال فهم</span><span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm text-white">١</span></div>
          <p className="mb-5 font-semibold leading-7">أي عامل يساعد أكثر على تثبيت المعلومات في الذاكرة العاملة؟</p>
          <div className="flex flex-col gap-2 text-sm"><span className="rounded-[12px] border border-border bg-card px-4 py-3 text-muted-foreground">زيادة عدد المعلومات في الوقت نفسه</span><span className="rounded-[12px] border border-primary bg-primary-50 px-4 py-3 font-semibold text-primary">تقليل المشتتات والتركيز على مهمة واحدة</span><span className="rounded-[12px] border border-border bg-card px-4 py-3 text-muted-foreground">تكرار المعلومة دون فهم</span></div>
        </div>
        <div className="flex flex-col gap-3 rounded-[20px] border border-border p-5"><div className="flex items-center gap-2 font-bold"><MessageCircle className="size-5 text-primary" />المساعد الذكي</div><p className="rounded-[16px] bg-primary-50 p-4 text-sm leading-7">أحسنت. تقليل المشتتات يترك مساحة أكبر لمعالجة المعلومة وربطها بما تعرفه.</p><p className="mt-auto text-xs text-muted-foreground">موثّق من صفحة ١٢</p></div>
      </CardContent>
      <CardFooter className="justify-between gap-4 border-t bg-transparent px-5 py-4 min-[600px]:px-6">
        <div className="flex items-center gap-2 text-sm"><span className="flex size-7 items-center justify-center rounded-full bg-primary text-white">١</span><span>فهم</span><span className="text-muted-foreground">•••</span><span className="flex size-7 items-center justify-center rounded-full border border-border">٢</span><span className="hidden min-[600px]:inline">تطبيق</span></div>
        <Link href="/dashboard" className={buttonVariants({ size: "sm" })}>التالي<ArrowLeft data-icon="inline-end" /></Link>
      </CardFooter>
    </Card>
  );
}

function FeatureNote({ icon: Icon, title, children }: { icon: typeof Target; title: string; children: React.ReactNode }) {
  return <div className="flex gap-4 min-[1080px]:flex-col"><span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-white/25 text-gold-300"><Icon className="size-5" /></span><div><h3 className="font-display text-2xl font-black">{title}</h3><p className="mt-2 leading-7 text-white/60">{children}</p></div></div>;
}

function MasteryNode({ icon: Icon, value, color, position }: { icon: typeof BookOpen; value: string; color: string; position: string }) {
  return <div className={cn("relative z-10 flex items-center gap-4 min-[600px]:flex-col", position)}><span className={cn("flex size-20 items-center justify-center rounded-full text-white", color)}><Icon className="size-7" /></span><span className="font-display text-2xl font-black">{value}</span></div>;
}

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <Navbar />
      <main>
        <section className="relative pb-24 pt-32 min-[600px]:pb-32 min-[600px]:pt-40">
          <div className="mx-auto grid w-full max-w-[1590px] items-center gap-14 px-2 min-[600px]:px-8 min-[980px]:grid-cols-[0.88fr_1.12fr] min-[980px]:gap-16 min-[1200px]:px-12">
            <div className="px-3 min-[600px]:px-0"><h1 className="font-display text-[clamp(3.25rem,5vw,5.4rem)] font-black leading-[1.08] text-foreground">من الملزمة<br />إلى فهمٍ يبقى</h1><p className="mt-7 max-w-[620px] text-lg leading-8 text-muted-foreground min-[600px]:text-xl min-[600px]:leading-9">حوّل ملفات PDF والمحاضرات المسجّلة إلى مسار دراسي متكيّف مع مستواك؛ يوضح الفكرة، يختبر فهمك، ويعرف متى تحتاج المراجعة.</p><div className="mt-9 flex flex-col gap-3 min-[420px]:flex-row"><Link href="/dashboard/upload" className={buttonVariants({ size: "lg" })}>ابدأ بمادتك<ArrowLeft data-icon="inline-end" /></Link><Link href="#how" className={buttonVariants({ variant: "outline", size: "lg" })}>شاهد كيف يعمل<Play data-icon="inline-end" /></Link></div></div>
            <ProductCanvas />
          </div>
        </section>

        <section id="how" className="rounded-t-[28px] border-t border-border bg-card py-24 min-[600px]:py-32">
          <div className="mx-auto w-full max-w-[1590px] px-4 min-[600px]:px-8 min-[1200px]:px-12">
            <div className="max-w-3xl"><h2 className="font-display text-[clamp(2.8rem,4vw,4.5rem)] font-black leading-[1.15]">كل مادة، لها طريقها</h2><p className="mt-5 text-lg leading-8 text-muted-foreground">لا نفرض قالبًا واحدًا على كل المواد. نقرأ بنية محتواك ونبني رحلة تناسبها وتناسبك.</p></div>
            <div className="relative mt-16 grid gap-12 min-[760px]:grid-cols-3 min-[760px]:gap-8">
              <svg aria-hidden="true" className="absolute inset-x-[12%] top-10 hidden h-20 w-[76%] min-[760px]:block" viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="M0 48 C180 5 320 95 500 50 S820 4 1000 48" fill="none" stroke="url(#journey-gradient)" strokeWidth="4" strokeLinecap="round" className="journey-line" /><defs><linearGradient id="journey-gradient" x1="0" x2="1"><stop stopColor="#3B82F6" /><stop offset="0.5" stopColor="#10B981" /><stop offset="1" stopColor="#7C3AED" /></linearGradient></defs></svg>
              {journeySteps.map((step, index) => <article key={step.number} className="relative z-10 flex flex-col gap-5"><div className="flex items-center gap-4 min-[760px]:flex-col min-[760px]:text-center"><span data-color={step.color} className="step-node flex size-20 shrink-0 items-center justify-center rounded-full border-2 bg-card font-display text-3xl font-black">{step.number}</span><div><h3 className="font-display text-3xl font-black leading-tight">{step.title}</h3><p className="mt-2 leading-7 text-muted-foreground">{step.description}</p></div></div><JourneyVisual index={index} /></article>)}
            </div>
          </div>
        </section>

        <section id="features" className="bg-card px-2 pb-24 min-[600px]:px-8 min-[600px]:pb-32">
          <div className="mx-auto max-w-[1590px] rounded-[28px] bg-dark-gradient px-4 py-16 text-white min-[600px]:px-8 min-[600px]:py-20 min-[1200px]:px-12">
            <div className="mx-auto max-w-4xl text-center"><h2 className="font-display text-[clamp(2.8rem,4vw,4.5rem)] font-black leading-[1.12]">تذاكر بوضوح، مو بكثرة</h2><p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-white/65">شرحٌ من مصدرك، سؤال في وقته، ومساعد يفهم أين توقفت بالضبط.</p></div>
            <div className="mt-14 grid items-center gap-8 min-[1080px]:grid-cols-[240px_minmax(0,1fr)_240px]"><div className="grid gap-8 min-[600px]:grid-cols-2 min-[1080px]:grid-cols-1"><FeatureNote icon={Target} title="مسار يتكيّف معك">يعيد ترتيب الموضوعات حسب تقدمك، لا حسب ترتيب الصفحات فقط.</FeatureNote><FeatureNote icon={FileText} title="من مصادر موثّقة">كل تفسير يرجع إلى الصفحة أو التوقيت الذي أُخذ منه.</FeatureNote></div><LearningInterface /><div className="grid gap-8 min-[600px]:grid-cols-2 min-[1080px]:grid-cols-1"><FeatureNote icon={Play} title="يدعم المحاضرات">يفهم التسجيل ويربط الفكرة بلحظتها في الصوت.</FeatureNote><FeatureNote icon={MessageCircle} title="مساعد يفهم سياقك">اسأل بلغتك، وخذ إجابة مبنية على مادتك نفسها.</FeatureNote></div></div>
          </div>
        </section>

        <section id="benefits" className="bg-background py-24 min-[600px]:py-32">
          <div className="mx-auto grid w-full max-w-[1590px] items-center gap-16 px-4 min-[600px]:px-8 min-[940px]:grid-cols-[0.9fr_1.1fr] min-[1200px]:px-12">
            <div><h2 className="font-display text-[clamp(2.8rem,4vw,4.5rem)] font-black leading-[1.15]">كل جلسة تعرف<br />خطوتك التالية</h2><div className="mt-10 flex flex-col">{benefits.map(({ icon: Icon, title, description }) => <div key={title} className="grid grid-cols-[48px_1fr] gap-4 border-b border-border py-6 first:border-t"><span className="flex size-12 items-center justify-center rounded-[16px] border border-primary/20 text-primary"><Icon className="size-5" /></span><div><h3 className="font-display text-2xl font-black">{title}</h3><p className="mt-2 leading-7 text-muted-foreground">{description}</p></div></div>)}</div></div>
            <div className="relative min-h-[430px] overflow-hidden rounded-[28px] bg-card p-6 min-[600px]:p-10"><div className="absolute inset-x-8 top-1/2 h-2 -translate-y-1/2 rounded-full bg-elevated" /><div className="absolute inset-y-8 left-1/2 w-2 -translate-x-1/2 rounded-full bg-elevated min-[600px]:hidden" /><div className="relative grid h-full min-h-[350px] grid-rows-3 items-center gap-6 min-[600px]:grid-cols-3 min-[600px]:grid-rows-1"><MasteryNode icon={BookOpen} value="فهم" color="bg-primary" position="self-start min-[600px]:self-center" /><MasteryNode icon={CircleHelp} value="اختبار" color="bg-gold-400" position="self-center" /><MasteryNode icon={BarChart3} value="إتقان" color="bg-primary-500" position="self-end min-[600px]:self-center" /></div></div>
          </div>
        </section>

        <section className="px-2 pb-10 min-[600px]:px-8 min-[600px]:pb-12"><div className="relative mx-auto grid max-w-[1590px] items-center gap-8 overflow-hidden rounded-[28px] bg-cta-gradient px-6 py-14 text-white min-[600px]:px-10 min-[600px]:py-16 min-[860px]:grid-cols-[1fr_auto] min-[1200px]:px-16"><div aria-hidden="true" className="cta-lines absolute inset-y-0 left-0 w-1/2 opacity-50" /><div className="relative z-10"><h2 className="font-display text-[clamp(2.8rem,5vw,5rem)] font-black leading-[1.08]">خلّ مادتك تشرح نفسها</h2><p className="mt-5 max-w-2xl text-lg leading-8 text-white/70">ارفع ملفك أو سجّل محاضرتك، ودع شارح يبني لك مسارًا واضحًا يتكيّف معك خطوة بخطوة.</p></div><Link href="/dashboard/upload" className={cn(buttonVariants({ size: "lg" }), "relative z-10 bg-white text-foreground hover:bg-white/90")}>ابدأ الآن<ArrowLeft data-icon="inline-end" /></Link></div></section>
      </main>
      <footer className="px-4 pb-10 min-[600px]:px-8"><div className="mx-auto flex max-w-[1590px] flex-col items-center justify-between gap-6 border-t border-border pt-8 text-sm text-muted-foreground min-[760px]:flex-row"><Link href="/" className="font-display text-3xl font-black text-secondary">شارح</Link><div className="flex flex-wrap items-center justify-center gap-6"><Link href="#how" className="transition-colors hover:text-foreground">كيف يعمل</Link><Link href="#features" className="transition-colors hover:text-foreground">المميزات</Link><Link href="/pitch" className="transition-colors hover:text-foreground">عن المشروع</Link></div><span>© ٢٠٢٦ شارح. صُمم لرحلة فهم أوضح.</span></div></footer>
    </div>
  );
}
