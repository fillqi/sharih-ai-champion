<div align="center" dir="rtl">

# شارح | Sharh

### رفيق دراسي عربي يفهم مادتك ويكيّف الشرح مع فجواتك

**AI-powered Arabic learning companion · AI Champion 2026 (Tuwaiq Academy)**

[![CI](https://github.com/fillqi/sharih-ai-champion/actions/workflows/ci.yml/badge.svg)](https://github.com/fillqi/sharih-ai-champion/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![Gemini](https://img.shields.io/badge/Gemini-3.5_Flash--Lite-8E75B2?logo=googlegemini&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)

[Features](#overview) · [رحلة الطالب](#رحلة-الطالب) · [التشغيل المحلي](#التشغيل-المحلي)

</div>

## Overview

**Sharh (شارح)** is an Arabic-first AI learning companion developed for Tuwaiq Academy's AI Champion 2026 hackathon. It transforms a PDF or lecture recording into structured Arabic lessons, interactive quizzes, and personalized explanations with references to the original source.

- **Multimodal learning:** Understands PDFs and lecture audio with Google Gemini.
- **Source-grounded explanations:** Connects learning content to page numbers or timestamps.
- **Adaptive assessment:** Uses answer correctness and confidence to identify knowledge gaps and select a suitable next question.
- **Personalized support:** Provides targeted explanations, an Arabic AI tutor, and voice narration via Gemini TTS.
- **Mastery map:** Shows concept-level progress and areas that need further practice.

Built with **Next.js, React, TypeScript, Tailwind CSS, and Google Gemini**. The current version is a functional hackathon prototype for local, single-user learning; a valid Gemini API key is required for live AI features.

## حالة المشروع

| البند | الحالة |
|---|---|
| النسخة | V3 — نموذج أولي وظيفي |
| التحقق الآلي | ESLint + الاختبارات + بناء الإنتاج عبر GitHub Actions |
| التخزين | ملف JSON محلي لمستخدم واحد |
| مفاتيح API | تُضبط محليًا على الخادم عبر متغيرات البيئة |

## الفكرة باختصار

يحوّل «شارح» ملفًا دراسيًا بصيغة PDF أو تسجيل محاضرة إلى تجربة تعلم عربية متكاملة: دروس موثقة بمراجع الصفحات أو التوقيتات، شرح صوتي، مدرس مقيد بالمصدر، وأسئلة تتغير وفق إجابة الطالب ودرجة ثقته.

بدل إعطاء جميع الطلاب الإجابة نفسها، يبني «شارح» خريطة إتقان لكل مفهوم ويحدد الخطوة التعليمية التالية للمفهوم الأضعف.

## ما الذي يميّز شارح؟

| القدرة | ما يراه الطالب | ما يحدث تقنيًا |
|---|---|---|
| فهم متعدد الوسائط | رفع PDF أو تسجيل صوتي | يُرسل المصدر نفسه إلى Gemini عبر `inlineData` أو Files API |
| شرح موثّق | مرجع صفحة أو توقيت مع كل درس | مخرجات منظمة تربط كل مقطع بمصدره |
| اختبار تكيفي | سؤال تالٍ يناسب الفجوة | الإتقان يتأثر بصحة الإجابة ودرجة الثقة |
| علاج مخصص | شرح جديد بعد الخطأ | Gemini يولّد معالجة للمفهوم الضعيف من المادة نفسها |
| مدرس عربي | محادثة داخل الدرس | الإجابات مقيدة بالمحتوى وتستشهد بمرجع المصدر |
| تجربة صوتية | صوت سعودي تعليمي ثابت | Gemini TTS يولّد «صوت شارح» عند أول تشغيل ويحفظه لإعادة الاستخدام |

## رحلة الطالب

```mermaid
flowchart RL
    A["رفع PDF أو تسجيل محاضرة"] --> B["Gemini يفهم المصدر مباشرة"]
    B --> C["مقاطع موثقة بصفحة أو توقيت"]
    C --> D["دروس وشرح وأسئلة"]
    D --> E["إجابة الطالب ودرجة ثقته"]
    E --> F["خريطة إتقان وشرح علاجي"]
    F --> G["السؤال الأنسب التالي"]
```

<table>
  <tr>
    <td width="50%"><img src="./docs/images/sharih-step-1-upload.jpg" alt="الخطوة 1: رفع PDF أو تسجيل محاضرة في شارح"></td>
    <td width="50%"><img src="./docs/images/sharih-step-2-grounded-lesson.jpg" alt="الخطوة 2: درس عربي موثق بصفحات المصدر"></td>
  </tr>
  <tr>
    <td align="center"><strong>1. رفع المصدر</strong><br><sub>PDF أو تسجيل محاضرة</sub></td>
    <td align="center"><strong>2. درس عربي موثّق</strong><br><sub>شرح مقيد بصفحات أو توقيتات المصدر</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="./docs/images/sharih-step-3-adaptive-feedback.jpg" alt="الخطوة 3: تغذية راجعة تكيفية بعد إجابة الطالب"></td>
    <td width="50%"><img src="./docs/images/sharih-step-4-mastery-map.jpg" alt="الخطوة 4: خريطة إتقان المفاهيم بعد الاختبار"></td>
  </tr>
  <tr>
    <td align="center"><strong>3. اكتشاف الفجوة</strong><br><sub>شرح علاجي وسؤال تالٍ يتكيّف مع المستوى</sub></td>
    <td align="center"><strong>4. خريطة الإتقان</strong><br><sub>نقاط القوة والمفاهيم التي تحتاج مراجعة</sub></td>
  </tr>
</table>

## البنية التقنية

- **الواجهة:** Next.js 16، React 19، TypeScript، Tailwind CSS، Framer Motion.
- **الذكاء الاصطناعي:** Gemini 3.5 Flash-Lite عبر الحزمة الرسمية `@google/genai`.
- **المدخلات:** PDF وMP3 وWAV وM4A وAAC وOGG وFLAC، بحد أقصى 50MB.
- **التخصيص:** محرك إتقان يدمج صحة الإجابة مع ثقة الطالب ويختار الهدف التالي.
- **الأمان:** مفتاح Gemini على الخادم، وتصحيح الاختبار خادمي دون كشف الإجابات مسبقًا.
- **الصوت:** Gemini TTS ببصمة سعودية تعليمية ثابتة؛ ElevenLabs مزود احتياطي، وصوت الجهاز حل أخير يختاره المستخدم بوضوح.
- **الفيديو:** Manim تكامل اختياري؛ تبويب المشاهدة يعرض مشاهد Gemini المنظمة مع التعليق الصوتي حتى من دونه.

## التشغيل المحلي

### المتطلبات

- Node.js 22 أو أحدث
- npm
- مفتاح Gemini API من [Google AI Studio](https://aistudio.google.com/api-keys)

### الخطوات

```bash
git clone https://github.com/fillqi/sharih-ai-champion.git
cd sharih-ai-champion
npm ci
cp .env.example .env.local
npm run dev
```

أضف مفتاحك داخل `.env.local`:

```dotenv
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_TTS_MODEL=gemini-3.1-flash-tts-preview
GEMINI_TTS_VOICE=Sadaltager
```

ثم افتح [http://localhost:3000](http://localhost:3000). لا تضع المفتاح داخل كود المتصفح أو ترفعه إلى GitHub.

## متغيرات البيئة

| المتغير | الحالة | الاستخدام |
|---|---|---|
| `GEMINI_API_KEY` | مطلوب | التحليل والتقسيم والتوليد والمحادثة والشرح العلاجي |
| `GEMINI_MODEL` | اختياري | الافتراضي `gemini-3.5-flash-lite` |
| `GEMINI_TTS_MODEL` | اختياري | نموذج صوت شارح؛ الافتراضي `gemini-3.1-flash-tts-preview` |
| `GEMINI_TTS_VOICE` | اختياري | بصمة الصوت؛ الافتراضي `Sadaltager` بنبرة تعليمية واسعة المعرفة |
| `SHARIH_VOICE_PROFILE` | اختياري | تعليمات النبرة واللكنة والسرعة؛ توجد بصمة سعودية افتراضية داخل الخادم |
| `SHARIH_MAX_LESSONS` | اختياري | عدد الدروس في كل رفع؛ الافتراضي 3 والحد الأعلى 8 |
| `SHARIH_DATA_FILE` | اختياري | مسار ملف التخزين المحلي؛ الافتراضي `.data/sharih-store.json` |
| `ELEVENLABS_API_KEY` | اختياري | مزود صوت احتياطي إذا تعذر Gemini TTS |
| `ELEVENLABS_VOICE_ID` | اختياري | تحديد صوت ElevenLabs الاحتياطي |
| `MANIM_WORKER_URL` | اختياري | إنشاء فيديو تعليمي من المشاهد المنظمة |

## الاختبارات والتحقق

شغّل الفحص الكامل بأمر واحد:

```bash
npm run check
```

ويشمل ESLint، اختبارات محرك التكيف، فحص TypeScript، وبناء Next.js للإنتاج. كما يشغّل GitHub Actions الفحص نفسه تلقائيًا عند كل تحديث للفرع `main`.

### التحقق الوظيفي أثناء تطوير المشروع

- PDF عربي: فُهم مباشرة وربطت الدروس بمراجع الصفحات من المصدر.
- تسجيل WAV عربي مدته 21.7 ثانية: مرجعان زمنيان نتج عنهما درسان.
- بصمة «صوت شارح» عبر Gemini TTS: ملف WAV أحادي القناة 24kHz اشتغل من الواجهة وحُفظ لإعادة الاستخدام.
- خطأ بثقة عالية: خفّض إتقان المفهوم واختار سؤالًا تاليًا للمفهوم نفسه.
- مدرس Gemini أجاب من الدرس وأرفق مرجع `[صفحة 1]`.
- مفتاح الإجابة والشرح لا يصلان للمتصفح قبل إرسال الإجابة.

## هيكل المشروع

```text
src/app/                 واجهات Next.js ومسارات API
src/lib/agents/          تقسيم المصدر والتوليد والمدرس والمعالجة
src/lib/utils/gemini.ts  تكامل Gemini متعدد الوسائط
src/lib/adaptive.ts      حساب الإتقان واختيار السؤال التالي
tests/                   اختبارات محرك التكيف وحماية الإجابات
docs/images/             لقطات موثقة لرحلة الطالب في V3
```

## حدود النسخة الحالية

- البيانات محفوظة محليًا في ملف JSON وتعود بعد إعادة تشغيل الخادم، لكنها لا تتزامن بين الأجهزة.
- لا يوجد نظام حسابات في النسخة الحالية؛ النسخة مصممة للاستخدام الفردي محليًا أو على خادم واحد.
- نجاح التكامل الحي يتطلب مفتاح Gemini API صالحًا.

## الفريق

- **فيصل محمد الفيفي** — قائد الفريق والمطوّر التقني.
- **إيلاف فالح العتيبي** — مسؤولة تجربة المستخدم والمحتوى التعليمي.

تم تطوير المشروع ضمن تحدي AI Champion 2026 في أكاديمية طويق.

## المساهمة والأمان

- راجع [دليل المساهمة](./CONTRIBUTING.md) قبل فتح Pull Request.
- للإبلاغ عن ثغرة أو تسريب مفتاح، اتبع [سياسة الأمان](./SECURITY.md) ولا تنشر التفاصيل في Issue عامة.

## الترخيص

حقوق النشر محفوظة لفريق «شارح». لا يمنح هذا المستودع ترخيصًا مفتوح المصدر حاليًا.
