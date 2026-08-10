"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Trophy,
  XCircle,
} from "lucide-react";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/ui/motion";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type {
  AdaptiveTarget,
  ConceptMastery,
  PublicQuizQuestion,
  QuizConfidence,
} from "@/lib/types";

interface SubmittedAnswer {
  questionId: string;
  selectedAnswer: string;
  confidence: QuizConfidence;
}

interface AnswerFeedback {
  questionId: string;
  isCorrect: boolean;
  correctAnswer: string;
  explanationAr: string;
  concept: string;
  remediationAr: string;
  adaptationReasonAr: string;
}

interface QuizResponse {
  attemptId: string;
  chapterId: string | null;
  score: number;
  passed: boolean;
  completed: boolean;
  answeredCount: number;
  totalQuestions: number;
  feedback: AnswerFeedback | null;
  strongTopics: string[];
  weakTopics: string[];
  weakConcepts: string[];
  mastery: ConceptMastery[];
  nextTarget: AdaptiveTarget | null;
}

export default function QuizPage() {
  const router = useRouter();
  const params = useParams<{ lessonId: string }>();
  const lessonId = params.lessonId;
  const [questions, setQuestions] = useState<PublicQuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<QuizConfidence | null>(null);
  const [answeredState, setAnsweredState] = useState<"idle" | "correct" | "incorrect">("idle");
  const [showResults, setShowResults] = useState(false);
  const [resultsData, setResultsData] = useState<QuizResponse | null>(null);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [userAnswers, setUserAnswers] = useState<SubmittedAnswer[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [visitorId, setVisitorId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const storageKey = "sharih-visitor-id";
    let savedVisitorId = window.localStorage.getItem(storageKey);
    if (!savedVisitorId) {
      savedVisitorId =
        typeof window.crypto.randomUUID === "function"
          ? window.crypto.randomUUID()
          : `student-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(storageKey, savedVisitorId);
    }
    setVisitorId(savedVisitorId);
  }, []);

  useEffect(() => {
    if (!lessonId) return;
    let cancelled = false;

    async function loadQuiz() {
      try {
        setIsLoading(true);
        setErrorMessage(null);
        const response = await fetch(`/api/quiz/${lessonId}`, { cache: "no-store" });
        const data: unknown = await response.json();
        if (!response.ok) {
          const message =
            data !== null && typeof data === "object" && "error" in data
              ? String((data as { error: unknown }).error)
              : "تعذر تحميل الاختبار";
          throw new Error(message);
        }

        const payload = data as {
          questions?: PublicQuizQuestion[];
          nextTarget?: AdaptiveTarget | null;
        };
        const loadedQuestions = payload.questions ?? [];
        if (cancelled) return;

        setQuestions(loadedQuestions);
        const initialIndex = payload.nextTarget
          ? loadedQuestions.findIndex((question) => question.id === payload.nextTarget?.nextQuestionId)
          : 0;
        setCurrentIdx(initialIndex >= 0 ? initialIndex : 0);
      } catch (error: unknown) {
        if (!cancelled) {
          setErrorMessage(error instanceof Error ? error.message : "تعذر تحميل الاختبار");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadQuiz();
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  if (isLoading) {
    return <div className="p-20 text-center text-slate-500 font-bold">جاري تحميل الاختبار...</div>;
  }

  if (questions.length === 0) {
    return (
      <div className="p-20 text-center text-red-700 font-bold">
        {errorMessage || "لا توجد أسئلة جاهزة لهذا الدرس"}
      </div>
    );
  }

  const question = questions[currentIdx];
  const progress = (userAnswers.length / questions.length) * 100;
  const displayedQuestionNumber = answeredState === "idle"
    ? Math.min(userAnswers.length + 1, questions.length)
    : Math.max(1, userAnswers.length);

  const handleSelect = (text: string) => {
    if (answeredState !== "idle" || isSubmitting) return;
    setSelectedOpt(text);
  };

  const handleSubmit = async () => {
    if (!selectedOpt || !confidence || !visitorId || isSubmitting) return;

    const currentAnswer: SubmittedAnswer = {
      questionId: question.id,
      selectedAnswer: selectedOpt,
      confidence,
    };
    const nextAnswers = [
      ...userAnswers.filter((answer) => answer.questionId !== question.id),
      currentAnswer,
    ];

    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      const response = await fetch(`/api/quiz/${lessonId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptId,
          visitorId,
          currentQuestionId: question.id,
          answers: nextAnswers,
        }),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        const message =
          data !== null && typeof data === "object" && "error" in data
            ? String((data as { error: unknown }).error)
            : "تعذر تصحيح الإجابة";
        throw new Error(message);
      }

      const result = data as QuizResponse;
      if (!result.feedback) throw new Error("لم يصل تصحيح السؤال من الخادم");

      setAttemptId(result.attemptId);
      setUserAnswers(nextAnswers);
      setResultsData(result);
      setFeedback(result.feedback);
      setAnsweredState(result.feedback.isCorrect ? "correct" : "incorrect");
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : "تعذر تصحيح الإجابة");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = () => {
    if (resultsData?.completed) {
      setShowResults(true);
      return;
    }

    const answeredQuestionIds = new Set(userAnswers.map((answer) => answer.questionId));
    const targetedIndex = resultsData?.nextTarget
      ? questions.findIndex(
          (candidate) =>
            candidate.id === resultsData.nextTarget?.nextQuestionId &&
            !answeredQuestionIds.has(candidate.id),
        )
      : -1;
    const fallbackIndex = questions.findIndex((candidate) => !answeredQuestionIds.has(candidate.id));
    const nextIndex = targetedIndex >= 0 ? targetedIndex : fallbackIndex;

    if (nextIndex < 0) {
      setShowResults(true);
      return;
    }

    setCurrentIdx(nextIndex);
    setSelectedOpt(null);
    setConfidence(null);
    setFeedback(null);
    setAnsweredState("idle");
    setErrorMessage(null);
  };

  if (showResults) {
    const percent = resultsData?.score ?? 0;
    const passed = resultsData?.passed ?? false;
    const strongTopics = resultsData?.strongTopics ?? [];
    const weakConcepts = resultsData?.weakConcepts ?? [];
    const mastery = resultsData?.mastery ?? [];

    return (
      <div className="min-h-screen bg-[#F8FAFB] flex items-center justify-center p-6">
        <FadeIn className="w-full max-w-lg">
          <Card className="p-8 md:p-10 text-center shadow-lg border-transparent">
            <div
              className={cn(
                "w-24 h-24 mx-auto rounded-full flex items-center justify-center mb-6 shadow-sm border-4",
                passed
                  ? "bg-success/10 text-success border-success/20"
                  : "bg-warning/10 text-warning border-warning/20",
              )}
            >
              {passed ? <Trophy className="w-12 h-12" /> : <AlertTriangle className="w-12 h-12" />}
            </div>

            <h1 className="text-3xl font-bold text-slate-900 mb-2">
              {passed ? "كفو! أكملت الدرس بنجاح" : "تحتاج تراجع الدرس مرة ثانية"}
            </h1>
            <p className="text-slate-500 mb-8">
              {passed
                ? "درجتك 60% أو أعلى، وسجلنا الدرس كمكتمل."
                : "درجة النجاح 60%. راجع الشرح ثم جرّب الاختبار من جديد."}
            </p>

            <div className="text-6xl font-black text-slate-900 mb-2" dir="ltr">
              {percent}%
            </div>

            <div className="bg-slate-50 rounded-xl p-4 my-8 text-right border flex flex-col items-start w-full">
              <h4 className="font-bold text-slate-700 mb-3 flex items-center gap-2">
                <Brain className="w-4 h-4 text-primary" /> خريطة إتقانك
              </h4>
              <ul className="text-sm space-y-3 w-full text-slate-600 font-medium">
                {mastery.map((item) => (
                  <li key={item.concept} className="w-full">
                    <div className="flex justify-between gap-3 mb-1">
                      <span>{item.concept}</span>
                      <span dir="ltr" className="font-bold">
                        {item.score}%
                      </span>
                    </div>
                    <Progress value={item.score} className="h-1.5 bg-slate-200" />
                  </li>
                ))}
                {strongTopics.length > 0 && (
                  <li className="flex flex-col w-full border-t pt-3">
                    <span className="text-slate-500 mb-1">نقاط القوة:</span>
                    <span className="text-success font-bold text-base leading-relaxed">
                      {strongTopics.join("، ")}
                    </span>
                  </li>
                )}
                {weakConcepts.length > 0 && (
                  <li className="flex flex-col w-full border-t pt-3">
                    <span className="text-slate-500 mb-1">المفاهيم اللي تحتاج مراجعة:</span>
                    <span className="text-warning font-bold text-base leading-relaxed">
                      {weakConcepts.join("، ")}
                    </span>
                  </li>
                )}
              </ul>
            </div>

            <Button
              size="lg"
              className={cn(
                "w-full h-14 shadow-sm",
                passed ? "bg-success hover:bg-success/90" : "bg-warning text-white hover:bg-warning/90",
              )}
              onClick={() =>
                router.push(
                  passed && resultsData?.chapterId
                    ? `/dashboard/learning-path/${resultsData.chapterId}`
                    : `/dashboard/lesson/${lessonId}`,
                )
              }
            >
              {passed ? "ارجع لقائمة الدروس" : "راجع الدرس وحاول مرة ثانية"}
            </Button>
          </Card>
        </FadeIn>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="h-16 border-b border-border flex flex-col justify-center px-6 sticky top-0 bg-white z-10 w-full max-w-4xl mx-auto">
        <div className="flex items-center justify-between font-bold text-slate-600 text-sm mb-2 mt-4">
          <Link
            href={`/dashboard/lesson/${lessonId}`}
            className="flex items-center gap-2 hover:text-primary transition-colors"
          >
            <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
            اطلع من الاختبار الحين
          </Link>
          <div dir="ltr">
            سؤال {displayedQuestionNumber} من {questions.length}
          </div>
        </div>
        <Progress value={progress} className="h-1.5 rounded-none absolute bottom-0 left-0 right-0 bg-slate-100" />
      </div>

      <div className="max-w-2xl mx-auto py-12 px-6 pb-32">
        <FadeIn key={question.id}>
          <div className="flex items-center gap-2 text-xs font-bold text-primary mb-3">
            <Brain className="w-4 h-4" />
            <span>{question.concept}</span>
          </div>
          <h2 className="text-2xl md:text-3xl font-bold leading-relaxed text-slate-900 mb-10">
            {question.questionText}
          </h2>

          <StaggerContainer className="flex flex-col gap-4">
            {question.options.map((optText, idx) => {
              const isSelected = selectedOpt === optText;
              const isOptCorrect = feedback?.correctAnswer === optText;
              let stateClass = "border-border hover:border-primary/50 hover:bg-slate-50";

              if (answeredState !== "idle") {
                if (isOptCorrect) {
                  stateClass = "border-success bg-success/5 text-slate-900 ring-2 ring-success/20";
                } else if (isSelected) {
                  stateClass = "border-destructive bg-destructive/5 text-slate-900 ring-2 ring-destructive/20";
                } else {
                  stateClass = "opacity-50 border-border bg-white";
                }
              } else if (isSelected) {
                stateClass = "border-primary bg-primary/5 ring-2 ring-primary/20";
              }

              return (
                <StaggerItem key={optText}>
                  <button
                    onClick={() => handleSelect(optText)}
                    disabled={answeredState !== "idle" || isSubmitting}
                    className={cn(
                      "w-full text-right p-5 rounded-xl border-2 transition-all outline-none font-medium flex gap-4 text-slate-700",
                      stateClass,
                    )}
                  >
                    <div
                      className={cn(
                        "w-7 h-7 shrink-0 rounded border-2 flex items-center justify-center font-bold text-sm",
                        answeredState !== "idle" && isOptCorrect
                          ? "bg-success border-success text-white"
                          : answeredState !== "idle" && isSelected
                            ? "bg-destructive border-destructive text-white"
                            : isSelected
                              ? "border-primary text-primary"
                              : "border-slate-300 text-slate-400",
                      )}
                    >
                      {answeredState !== "idle" && isOptCorrect ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : answeredState !== "idle" && isSelected ? (
                        <XCircle className="w-5 h-5" />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span className="mt-0.5 leading-snug">{optText}</span>
                  </button>
                </StaggerItem>
              );
            })}
          </StaggerContainer>

          {answeredState === "idle" && (
            <FadeIn delay={0.4} className="mt-10 p-6 bg-[#F8FAFB] rounded-xl border border-border">
              <h4 className="text-sm font-bold text-slate-500 mb-4 text-center">
                كم نسبة تأكدك من الإجابة يا وحش؟
              </h4>
              <div className="flex gap-2">
                {[
                  {
                    id: "confident" as const,
                    label: "متأكد",
                    color: "bg-success/10 text-success hover:bg-success/20 border-success/20",
                  },
                  {
                    id: "uncertain" as const,
                    label: "شوي متردد",
                    color: "bg-warning/10 text-warning hover:bg-warning/20 border-warning/20",
                  },
                  {
                    id: "guessed" as const,
                    label: "تخمين",
                    color: "bg-slate-100 text-slate-500 hover:bg-slate-200 border-slate-200",
                  },
                ].map((confidenceOption) => (
                  <Button
                    key={confidenceOption.id}
                    variant="outline"
                    className={cn(
                      "flex-1 h-12 shadow-none border max-w-[33%] text-xs md:text-sm whitespace-normal text-center leading-tight",
                      confidenceOption.color,
                      confidence === confidenceOption.id && "ring-2 ring-offset-1",
                    )}
                    onClick={() => setConfidence(confidenceOption.id)}
                  >
                    {confidenceOption.label}
                  </Button>
                ))}
              </div>
            </FadeIn>
          )}

          {answeredState !== "idle" && feedback && (
            <FadeIn
              className={cn(
                "mt-8 p-5 rounded-xl border-2 flex gap-4",
                answeredState === "correct"
                  ? "bg-success/5 border-success/30 text-success"
                  : "bg-destructive/5 border-destructive/30 text-destructive",
              )}
            >
              <div className="shrink-0 mt-0.5">
                {answeredState === "correct" ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <XCircle className="w-6 h-6" />
                )}
              </div>
              <div>
                <h4
                  className={cn(
                    "font-bold text-lg mb-1",
                    answeredState === "correct" ? "text-emerald-900" : "text-red-900",
                  )}
                >
                  {answeredState === "correct" ? "كفو! إجابتك بمحلها" : "أوبس! نراجع هالنقطة"}
                </h4>
                <p className={answeredState === "correct" ? "text-emerald-800" : "text-red-800"}>
                  {feedback.remediationAr || feedback.explanationAr}
                </p>
                {feedback.adaptationReasonAr && (
                  <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-sm font-bold text-slate-700">
                    {feedback.adaptationReasonAr}
                  </p>
                )}
                {resultsData?.nextTarget && (
                  <p className="text-slate-600 mt-3 text-sm font-medium">
                    السؤال الجاي يتكيّف مع مستواك ويركّز على: {resultsData.nextTarget.concept}
                  </p>
                )}
              </div>
            </FadeIn>
          )}

          {errorMessage && <p className="mt-5 text-sm font-bold text-red-700 text-center">{errorMessage}</p>}
        </FadeIn>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-border p-4 glassmorphism-bottom z-20 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <div className="max-w-4xl mx-auto flex justify-end">
          {answeredState === "idle" ? (
            <Button
              size="lg"
              className="px-10 h-14 text-lg w-full sm:w-auto shadow-md"
              disabled={!selectedOpt || !confidence || !visitorId || isSubmitting}
              onClick={handleSubmit}
            >
              {isSubmitting ? "قاعد أشيّك..." : "شيّك على إجابتي"}
            </Button>
          ) : (
            <Button
              size="lg"
              className="px-10 h-14 text-lg w-full sm:w-auto shadow-md gap-2"
              onClick={handleNext}
            >
              {resultsData?.completed ? "عطني النتيجة الصدق" : "السؤال التالي"}
              <ArrowLeft className="w-5 h-5 rtl:-scale-x-100" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
