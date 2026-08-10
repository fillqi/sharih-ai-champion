import { BrainCircuit, Database, Languages, ShieldCheck, Volume2 } from "lucide-react";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";
import { Card } from "@/components/ui/card";

const SETTINGS = [
  {
    title: "لغة الشرح",
    value: "العربية أولًا • طابع سعودي",
    detail: "يستخدم شارح العربية الواضحة مع أمثلة قريبة من الطالب، مع إبقاء المصطلحات العلمية عند الحاجة.",
    icon: Languages,
  },
  {
    title: "مستوى الأسئلة",
    value: "يتكيّف تلقائيًا",
    detail: "لا نثبت مستوى سهل أو صعب يدويًا؛ صحة إجابتك وثقتك تحددان السؤال التالي.",
    icon: BrainCircuit,
  },
  {
    title: "الصوت",
    value: "صوت شارح السعودي • Gemini TTS",
    detail: "يُنشأ عند أول تشغيل ببصمة تعليمية ثابتة ثم يُحفظ لإعادة الاستخدام. ElevenLabs احتياطي، وصوت الجهاز خيار مؤقت ظاهر فقط عند تعذر الخادم.",
    icon: Volume2,
  },
  {
    title: "ملفات Gemini المؤقتة",
    value: "تُحذف بعد التحليل",
    detail: "الملفات الكبيرة التي تستخدم Files API تُحذف في نهاية عملية التحليل حتى عند حدوث خطأ.",
    icon: ShieldCheck,
  },
  {
    title: "حفظ بيانات النسخة",
    value: "تخزين محلي دائم",
    detail: "تُحفظ الفصول والدروس والمحادثات ومحاولات الاختبار محليًا وتعود بعد إعادة تشغيل الخادم.",
    icon: Database,
  },
];

export default function SettingsPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <FadeIn>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">إعدادات نسخة التحدي</h1>
        <p className="text-slate-500">هذه هي الخيارات الفعلية المطبقة في شارح، بدون باقات أو حسابات تجريبية.</p>
      </FadeIn>

      <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {SETTINGS.map((setting) => (
          <StaggerItem key={setting.title}>
            <Card className="h-full border-border p-6 shadow-sm">
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <setting.icon className="h-6 w-6" />
              </div>
              <h2 className="font-bold text-slate-900 mb-1">{setting.title}</h2>
              <p className="text-lg font-black text-primary mb-3">{setting.value}</p>
              <p className="text-sm leading-7 text-slate-600">{setting.detail}</p>
            </Card>
          </StaggerItem>
        ))}
      </StaggerContainer>
    </div>
  );
}
