"use client";

import { useState, useRef, useEffect } from "react";
import { FadeIn } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BookOpen, PlayCircle, MessageSquare, Send, CheckCircle2, Play, Pause, FileText, Clock3, Loader2, Volume2, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import ReactMarkdown from 'react-markdown';
import type { Lesson, LessonSourceEvidence, SceneConfig } from "@/lib/types";

type LessonTab = "read" | "watch" | "ask";

async function readJsonPayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type")?.toLowerCase() || "";
  if (!contentType.includes("application/json")) return null;
  return response.json().catch(() => null);
}

const LESSON_TABS: Array<{
  id: LessonTab;
  label: string;
  icon: typeof BookOpen;
}> = [
  { id: "read", label: "اقرا الزبدة", icon: BookOpen },
  { id: "watch", label: "تفرّج المقطع", icon: PlayCircle },
  { id: "ask", label: "اسأل شارح", icon: MessageSquare },
];

export default function LessonPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const [activeTab, setActiveTab] = useState<LessonTab>("read");
  const [hasEngaged, setHasEngaged] = useState(false);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    fetch(`/api/lessons/${id}`, { cache: "no-store" })
      .then(async (response) => {
        const payload = await readJsonPayload(response);
        if (!response.ok) {
          const message =
            payload !== null && typeof payload === "object" && "error" in payload
              ? String((payload as { error: unknown }).error)
              : "تعذر تحميل الدرس";
          throw new Error(message);
        }
        return payload as Lesson;
      })
      .then((data) => {
        if (!cancelled) setLesson(data);
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : "تعذر تحميل الدرس");
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!lesson && loadError) {
    return (
      <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-red-700">
        <p className="mb-4 font-bold">{loadError}</p>
        <Link href="/dashboard/subjects" className="font-bold text-primary hover:underline">ارجع إلى موادك</Link>
      </div>
    );
  }

  if (!lesson) {
    return <div className="p-20 text-center text-slate-500 font-bold">جاري تحميل الدرس...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-[calc(100vh-140px)]">
      <FadeIn className="mb-6">
        <div className="flex items-center gap-3 text-primary font-medium mb-3">
          <Link href={`/dashboard/learning-path/${lesson.chapterId}`} className="hover:underline">عودة للمسار</Link>
          <span>/</span>
          <span className="text-slate-500">الدرس {lesson.lessonNumber}</span>
        </div>
        <h1 className="text-3xl font-bold text-slate-900">{lesson.titleAr}</h1>
      </FadeIn>

      <div className="flex flex-col flex-1 min-h-0 bg-white border border-border shadow-sm rounded-xl overflow-hidden relative">
        <div className="flex px-2 pt-2 border-b border-border bg-[#F8FAFB] shrink-0">
          {LESSON_TABS.map((tab) => (
             <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id !== "read") setHasEngaged(true);
              }}
              className={cn(
                "relative flex items-center gap-2 px-6 py-4 text-sm font-bold transition-colors outline-none",
                activeTab === tab.id ? "text-primary" : "text-slate-500 hover:text-slate-700 hover:bg-slate-100/50 rounded-t-lg"
              )}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="active-tab-indicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === "read" && <ReadTabContent text={lesson.lessonTextAr} evidence={lesson.sourceEvidence || []} onScrollEnd={() => setHasEngaged(true)} />}
          {activeTab === "watch" && <WatchTabContent lesson={lesson} />}
          {activeTab === "ask" && <AskTabContent lessonId={lesson.id} onMessage={() => setHasEngaged(true)} />}
        </div>
      </div>

      <FadeIn className="mt-6 flex justify-end shrink-0 py-2">
        <Button 
          size="lg" 
          className="text-lg px-8 h-14 shadow-md w-full sm:w-auto"
          disabled={!hasEngaged}
          onClick={() => router.push(`/quiz/${lesson.id}`)}
        >
          يلا نختبرك الحين
        </Button>
      </FadeIn>
    </div>
  );
}

function ReadTabContent({ text, evidence, onScrollEnd }: { text: string, evidence: LessonSourceEvidence[], onScrollEnd: () => void }) {
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const contentElement = contentRef.current;
    const handleScroll = () => {
      if (!contentElement) return;
      const { scrollTop, scrollHeight, clientHeight } = contentElement;
      if (scrollTop + clientHeight >= scrollHeight - 100) {
        onScrollEnd();
      }
    };
    contentElement?.addEventListener("scroll", handleScroll);
    return () => contentElement?.removeEventListener("scroll", handleScroll);
  }, [onScrollEnd]);

  return (
    <div ref={contentRef} className="h-full overflow-y-auto p-6 md:p-12">
      <div className="max-w-[720px] mx-auto prose prose-slate prose-lg rtl:prose-p:leading-8 rtl:mb-8 font-sans" dir="rtl">
        {text ? (
           <ReactMarkdown>{text}</ReactMarkdown>
        ) : (
           <div className="text-[18px] text-slate-700 leading-relaxed font-medium mb-6 whitespace-pre-wrap">المحتوى جاري التوليد...</div>
        )}

        {evidence.length > 0 && (
          <section className="not-prose mt-10 rounded-2xl border border-blue-100 bg-blue-50/60 p-5">
            <h3 className="mb-1 flex items-center gap-2 text-base font-black text-slate-900">
              <FileText className="h-5 w-5 text-primary" /> الدليل من مادتك
            </h3>
            <p className="mb-4 text-sm text-slate-600">الشرح مبني على هذه الصفحات أو المقاطع من الملف الذي رفعته.</p>
            <div className="space-y-3">
              {evidence.map((item, index) => (
                <div key={`${item.sourceRef.label}-${index}`} className="rounded-xl border border-blue-100 bg-white p-4">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-black text-primary">
                      {item.sourceRef.type === "timestamp" ? <Clock3 className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
                      {item.sourceRef.label}
                    </span>
                    <span className="text-sm font-bold text-slate-800">{item.heading}</span>
                  </div>
                  <p className="text-sm leading-7 text-slate-600">{item.excerpt}{item.excerpt.length >= 280 ? "…" : ""}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        
        <p className="text-[18px] text-slate-500 italic mt-8 text-center pt-8 border-t border-border mt-10">
          (انزل تحت للآخر عشان النظام يحسب لك إنك شفت الصفحة)
        </p>
      </div>
    </div>
  );
}

function WatchTabContent({ lesson }: { lesson: Lesson }) {
  const [hasMarkedWatched, setHasMarkedWatched] = useState(false);
  const { videoUrl, audioUrl, sceneConfig } = lesson;
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState(audioUrl);
  const [audioProvider, setAudioProvider] = useState<"gemini" | "elevenlabs" | null>(lesson.audioProvider || null);
  const [isPreparingAudio, setIsPreparingAudio] = useState(false);
  const [pendingAutoplay, setPendingAutoplay] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [fallbackSceneIndex, setFallbackSceneIndex] = useState(0);
  const [playbackError, setPlaybackError] = useState("");

  const scenes = (Array.isArray(sceneConfig) ? sceneConfig : []).map((s, index) => ({
    ...s,
    id: `scene-${index}`,
  }));

  useEffect(() => {
    setResolvedAudioUrl(audioUrl);
    setAudioProvider(lesson.audioProvider || null);
  }, [audioUrl, lesson.audioProvider]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration || 0);
    const onEnded = () => setIsPlaying(false);
    
    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', onEnded);
    
    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', onEnded);
    };
  }, [resolvedAudioUrl]);

  useEffect(() => {
    if (!pendingAutoplay || !resolvedAudioUrl || !audioRef.current) return;

    const audio = audioRef.current;
    audio.load();
    void audio.play()
      .then(() => {
        setIsPlaying(true);
        setPendingAutoplay(false);
      })
      .catch(() => {
        setPendingAutoplay(false);
        setPlaybackError("جهزنا الصوت، لكن المتصفح منع التشغيل التلقائي. اضغط تشغيل مرة ثانية.");
      });
  }, [pendingAutoplay, resolvedAudioUrl]);

  useEffect(() => {
    if (!isPlaying || resolvedAudioUrl || videoUrl || scenes.length < 2) return;

    const interval = window.setInterval(() => {
      setFallbackSceneIndex((current) => (current + 1) % scenes.length);
    }, 6500);

    return () => window.clearInterval(interval);
  }, [isPlaying, resolvedAudioUrl, scenes.length, videoUrl]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    };
  }, []);

  const playWithDeviceVoice = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setPlaybackError("متصفحك لا يدعم القراءة الصوتية. استخدم تبويب القراءة أو متصفحًا حديثًا.");
      return;
    }

    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(lesson.videoScript || lesson.lessonTextAr);
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((voice) => voice.lang.toLowerCase() === "ar-sa")
      || voices.find((voice) => voice.lang.toLowerCase().startsWith("ar"));
    if (arabicVoice) utterance.voice = arabicVoice;
    utterance.lang = arabicVoice?.lang || "ar-SA";
    utterance.rate = 0.94;
    utterance.pitch = 0.98;
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = () => {
      setIsPlaying(false);
      setPlaybackError("تعذر تشغيل الصوت المؤقت من جهازك. تقدر تتابع الشرح المكتوب الآن.");
    };
    setFallbackSceneIndex(0);
    setPlaybackError("أنت تستخدم صوت جهازك مؤقتًا؛ هذا ليس صوت شارح المعتمد.");
    setIsPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  const togglePlay = async () => {
    setPlaybackError("");
    if (resolvedAudioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setPlaybackError("تعذر تشغيل الملف الصوتي. جرّب الضغط مرة ثانية.");
        }
      }
      return;
    }

    if (isPreparingAudio) return;
    setIsPreparingAudio(true);
    try {
      const response = await fetch(`/api/lessons/${lesson.id}/speech`, { method: "POST" });
      const payload = await readJsonPayload(response);
      if (!response.ok) {
        const message = payload !== null && typeof payload === "object" && "error" in payload
          ? String((payload as { error: unknown }).error)
          : response.status === 404
            ? "خدمة صوت شارح غير متاحة في الخادم الحالي. أعد تشغيل المشروع ثم حاول مرة أخرى."
            : "تعذر تجهيز صوت شارح الآن";
        throw new Error(message);
      }

      if (payload === null || typeof payload !== "object") {
        throw new Error("وصلت استجابة غير صالحة من خدمة الصوت");
      }
      const speech = payload as { audioUrl?: unknown; provider?: unknown };
      if (typeof speech.audioUrl !== "string") throw new Error("لم يصل ملف صوتي صالح");
      setResolvedAudioUrl(speech.audioUrl);
      setAudioProvider(speech.provider === "elevenlabs" ? "elevenlabs" : "gemini");
      setPendingAutoplay(true);
    } catch (error) {
      setPlaybackError(error instanceof Error ? error.message : "تعذر تجهيز صوت شارح الآن");
    } finally {
      setIsPreparingAudio(false);
    }
  };

  const currentSceneIndex = scenes.length === 0
    ? -1
    : duration > 0
      ? Math.min(Math.floor((currentTime / duration) * scenes.length), scenes.length - 1)
      : fallbackSceneIndex;
  const currentScene = currentSceneIndex >= 0 ? scenes[currentSceneIndex] : null;

  const sceneText = (value: unknown) => typeof value === "string" ? value : "";
  const firstSceneList = (scene: SceneConfig) => {
    const candidates = [
      scene.bullets,
      scene.points,
      scene.steps,
      scene.scenario_steps,
      scene.key_points,
      scene.left_points,
      scene.right_points,
    ];
    const found = candidates.find(Array.isArray);
    if (Array.isArray(found)) return found;

    return [
      sceneText(scene.definition) ||
      sceneText(scene.example) ||
      sceneText(scene.description) ||
      "تفاصيل...",
    ];
  };

  const renderScene = (scene: (SceneConfig & { id: string }) | null) => {
    if (!scene) return null;

    if (scene.type === "title" || scene.type === "summary" || scene.type === "quiz_intro") {
       return (
         <motion.div key={scene.id} initial={{opacity:0, scale:0.95}} animate={{opacity:1, scale:1}} exit={{opacity:0}} className="text-center z-10 w-full px-12">
            <h2 className="text-4xl md:text-5xl font-black text-white mb-6 drop-shadow-lg leading-tight">
               {sceneText(scene.title) || sceneText(scene.text) || sceneText(scene.term) || "الدرس"}
            </h2>
            {(sceneText(scene.subtitle) || sceneText(scene.description)) && (
               <p className="text-xl md:text-2xl text-slate-300 font-medium">
                  {sceneText(scene.subtitle) || sceneText(scene.description)}
               </p>
            )}
         </motion.div>
       )
    }

    // List and details format
    return (
      <motion.div key={scene.id} initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} exit={{opacity:0, y:-20}} className="w-full max-w-3xl text-right z-10 px-6">
         <h2 className="text-3xl md:text-4xl font-bold text-white mb-8 border-b-2 border-slate-700/50 pb-4 inline-block drop-shadow">
            {sceneText(scene.title) || sceneText(scene.term) || "نقطة مهمة"}
         </h2>
         <div className="flex flex-col gap-5">
           {firstSceneList(scene).map((item, i) => {
              // Handle strictly formatted arrays: ["Tech", "عربي", "🚀"] or normal strings
              const textContent = Array.isArray(item)
                ? item.map(sceneText).filter(Boolean).join(" - ")
                : typeof item === "object" && item !== null
                  ? JSON.stringify(item)
                  : String(item);
              return (
                 <motion.div initial={{opacity:0, x:20}} animate={{opacity:1, x:0}} transition={{delay: i * 0.3}} key={i} className="flex items-start gap-5 bg-slate-800/60 backdrop-blur-md p-6 rounded-2xl border border-slate-700/50 shadow-xl">
                    <div className="w-3.5 h-3.5 rounded-full bg-primary mt-2.5 shrink-0 shadow-[0_0_15px_rgba(var(--primary),0.5)]" />
                    <p className="text-xl md:text-2xl text-slate-100 leading-relaxed font-medium" dir="auto">{textContent}</p>
                 </motion.div>
              );
           })}
         </div>
      </motion.div>
    );
  };

  return (
    <div className="h-full overflow-y-auto p-4 md:p-8 flex flex-col items-center justify-center bg-slate-50">
      <div className="w-full max-w-4xl">
        <div className="relative w-full pb-[56.25%] bg-slate-900 rounded-2xl shadow-2xl overflow-hidden group mb-6 border border-slate-800 ring-4 ring-slate-900/5 ring-offset-2">
          
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0F172A] to-[#1E293B]">
            {videoUrl ? (
              <video controls src={videoUrl} className="absolute inset-0 w-full h-full object-contain bg-black" />
            ) : (
              <div className="absolute inset-0 flex flex-col w-full h-full">
                 {resolvedAudioUrl && <audio ref={audioRef} src={resolvedAudioUrl} preload="metadata" />}
                 
                 {/* Visual Canvas using framer-motion and sceneConfig */}
                 <div className="flex-1 flex items-center justify-center p-8 overflow-hidden relative">
                    <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-primary/20 rounded-full blur-[100px] -mr-32 -mt-32 pointer-events-none" />
                    <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-teal-500/10 rounded-full blur-[100px] -ml-32 -mb-32 pointer-events-none" />
                    <AnimatePresence mode="wait">
                       {currentScene ? renderScene(currentScene) : (
                         <p className="px-8 text-center text-lg font-bold text-slate-300">
                           الشرح الصوتي جاهز، لكن تعذر إنشاء مشاهد بصرية لهذا الدرس.
                         </p>
                       )}
                    </AnimatePresence>
                 </div>
                 
                 {/* Video Playback Controls Component */}
                 <div className="h-20 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800 flex items-center px-8 gap-6 z-20">
                    <button
                      onClick={() => void togglePlay()}
                      disabled={isPreparingAudio}
                      aria-label={isPreparingAudio ? "جاري تجهيز صوت شارح" : isPlaying ? "إيقاف الشرح الصوتي مؤقتًا" : "تشغيل الشرح الصوتي"}
                      className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-white hover:bg-primary/90 hover:scale-105 active:scale-95 transition-all shrink-0 shadow-lg shadow-primary/20 disabled:cursor-wait disabled:opacity-70"
                    >
                       {isPreparingAudio
                         ? <Loader2 className="w-6 h-6 animate-spin" />
                         : isPlaying
                           ? <Pause className="w-6 h-6 fill-white" />
                           : <Play className="w-6 h-6 fill-white ml-1" />}
                    </button>
                    <div className="flex-1 flex flex-col gap-2">
                       <div className="flex items-center justify-between gap-3 pr-2" dir="rtl">
                         <h4 className="min-w-0 truncate text-sm font-bold text-slate-300">{lesson.titleAr}</h4>
                         <span className="shrink-0 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-black text-slate-200">
                           {audioProvider === "gemini" ? "Gemini TTS · صوت شارح" : audioProvider === "elevenlabs" ? "صوت شارح" : "بصمة سعودية"}
                         </span>
                       </div>
                       <div className="h-2 bg-slate-800 rounded-full overflow-hidden relative cursor-pointer group">
                          <div className="absolute top-0 bottom-0 left-0 bg-primary group-hover:bg-primary/90 transition-all duration-100 ease-linear" style={{ width: `${duration ? (currentTime/duration)*100 : 0}%` }} />
                       </div>
                    </div>
                    <span className="text-slate-400 font-bold font-mono tracking-widest w-16 text-right shrink-0">
                       {resolvedAudioUrl ? `${Math.floor(currentTime / 60)}:${(Math.floor(currentTime % 60)).toString().padStart(2, '0')}` : isPreparingAudio ? "..." : "سعودي"}
                    </span>
                 </div>
              </div>
            )}
          </div>
        </div>

        {playbackError && (
          <div role="alert" className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <p>{playbackError}</p>
            {!resolvedAudioUrl && !isPreparingAudio && (
              <button type="button" onClick={playWithDeviceVoice} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-amber-900 transition hover:bg-amber-100">
                <Volume2 className="h-4 w-4" /> صوت الجهاز مؤقتًا
              </button>
            )}
          </div>
        )}
        
        <FadeIn>
           <Button variant="default" size="lg" className="gap-2 shadow-sm bg-success hover:bg-success/90 w-full mb-8 text-lg h-14" onClick={() => setHasMarkedWatched(true)} disabled={hasMarkedWatched}>
             <CheckCircle2 className="w-5 h-5" /> 
             {hasMarkedWatched ? "تم تسجيل مشاهدة الدرس" : "شفت الدرس واستفدت!"}
           </Button>
        </FadeIn>
      </div>
    </div>
  );
}

function AskTabContent({ lessonId, onMessage }: { lessonId: string, onMessage: () => void }) {
  const [msg, setMsg] = useState("");
  const [msgs, setMsgs] = useState<{ role: string, text: string }[]>([
    { role: "ai", text: "يا هلا فيك مع شارح! أنا مبرمج إني أكون فازع لك، أي سؤال يخص هالدرس أنا موجوود!" }
  ]);
  const [loading, setLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
     if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
     }
  }, [msgs, loading]);

  const send = async () => {
    if (!msg.trim() || loading) return;
    const newMsg = msg;
    setMsg("");
    setMsgs(prev => [...prev, { role: "user", text: newMsg }]);
    onMessage();
    setLoading(true);
    setChatError("");

    try {
      const res = await fetch(`/api/lessons/${lessonId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newMsg })
      });

      if (!res.ok) {
        const payload: unknown = await res.json().catch(() => null);
        const message =
          payload !== null && typeof payload === "object" && "error" in payload
            ? String((payload as { error: unknown }).error)
            : "تعذر إرسال السؤال إلى شارح";
        throw new Error(message);
      }
      if (!res.body) throw new Error("No readable stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");

      setMsgs(prev => [...prev, { role: "ai", text: "" }]);
      let aiFullMsg = "";
      let eventBuffer = "";
      const processEvent = (event: string) => {
        for (const line of event.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6);
          if (payload === "[DONE]") continue;
          const data = JSON.parse(payload) as { text?: unknown };
          if (typeof data.text !== "string") continue;
          aiFullMsg += data.text;
          setMsgs(prev => {
            const updated = [...prev];
            updated[updated.length - 1] = { role: "ai", text: aiFullMsg };
            return updated;
          });
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        eventBuffer += decoder.decode(value, { stream: true });
        const events = eventBuffer.split("\n\n");
        eventBuffer = events.pop() || "";
        for (const event of events) {
          if (event.trim()) processEvent(event);
        }
      }

      eventBuffer += decoder.decode();
      if (eventBuffer.trim()) processEvent(eventBuffer);
      if (!aiFullMsg.trim()) throw new Error("لم يصل رد من شارح. حاول مرة ثانية.");
    } catch (e) {
      setMsgs((previous) => {
        const lastMessage = previous.at(-1);
        return lastMessage?.role === "ai" && !lastMessage.text ? previous.slice(0, -1) : previous;
      });
      setChatError(e instanceof Error ? e.message : "تعذر إرسال السؤال إلى شارح");
    } finally {
      setLoading(false);
    }
  };

  const isWaitingForReply = loading && msgs[msgs.length - 1]?.role === "user";

  return (
    <div className="flex flex-col h-full bg-[#FAFBFA]/50">
      <div className="p-3 bg-secondary/10 border-b border-border flex justify-center sticky top-0 z-10 shrink-0">
        <p className="text-xs font-bold text-secondary flex items-center gap-2">
          <MessageSquare className="w-3.5 h-3.5" />
          أنا هنا فازع لك، فاهم الدرس وأسئلتك في الحفظ والصون!
        </p>
      </div>

      <div ref={scrollRef} className="flex-1 p-6 overflow-y-auto flex flex-col gap-6">
        {msgs.map((m, i) => (
          <div key={i} className={cn("flex max-w-[80%]", m.role === "user" ? "self-start" : "self-end")}>
            <div className={cn(
              "p-4 rounded-2xl shadow-sm text-[15px] font-medium leading-relaxed whitespace-pre-wrap",
              m.role === "user" 
                ? "bg-muted text-slate-800 rounded-tr-sm border border-border/50" 
                : "bg-white text-slate-800 border border-slate-200 rounded-tl-sm ring-1 ring-slate-100 ring-offset-2"
            )}>
              {m.text}
            </div>
          </div>
        ))}

        {isWaitingForReply && (
          <div className="flex max-w-[80%] self-end" role="status" aria-live="polite" aria-label="شارح يفكر في الرد">
            <div className="flex items-center gap-3 rounded-2xl rounded-tl-sm border border-primary/15 bg-white px-4 py-3 text-sm font-bold text-slate-600 shadow-sm ring-1 ring-primary/5 ring-offset-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
              </span>
              <span>شارح يفكر</span>
              <span className="flex items-center gap-1" aria-hidden="true">
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary motion-reduce:animate-pulse"
                    style={{ animationDelay: `${dot * 140}ms` }}
                  />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-white border-t border-border shrink-0">
        {chatError && <p role="alert" className="mb-3 text-sm font-bold text-red-700">{chatError}</p>}
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
          <Input 
            aria-label="اكتب سؤالك لشارح"
            className="flex-1 bg-slate-50 focus-visible:ring-secondary/20 border-slate-200 h-12" 
            placeholder="اسألني عن أي جزئية لحست مخك..." 
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            disabled={loading}
          />
          <Button type="submit" size="icon" aria-label="إرسال السؤال" disabled={loading || !msg.trim()} className="h-12 w-12 rounded-[8px] bg-secondary hover:bg-secondary/90 shrink-0 shadow-sm">
             <Send className="w-5 h-5 rtl:-scale-x-100" />
          </Button>
        </form>
      </div>
    </div>
  );
}
