import { NextRequest, NextResponse } from "next/server";
import { chaptersStore, lessonsStore, quizAttemptsStore } from "@/lib/store";
import { getLessonQuizProgress } from "@/lib/quiz-policy";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chapter = chaptersStore.get(id);
  
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const visitorId = req.nextUrl.searchParams.get("visitorId")?.trim();
  const lessonIds = new Set(chapter.lessonIds);
  const attemptsByLesson = new Map<string, Array<{ completed: boolean; score: number }>>();

  if (visitorId) {
    for (const attempt of quizAttemptsStore.values()) {
      if (attempt.visitorId !== visitorId || !lessonIds.has(attempt.lessonId)) continue;
      const attempts = attemptsByLesson.get(attempt.lessonId) ?? [];
      attempts.push({ completed: attempt.completed, score: attempt.score });
      attemptsByLesson.set(attempt.lessonId, attempts);
    }
  }

  const lessons = chapter.lessonIds.map(id => {
    const lesson = lessonsStore.get(id);
    if (!lesson) return null;
    const quizProgress = getLessonQuizProgress(attemptsByLesson.get(lesson.id) ?? []);
    return {
      id: lesson.id,
      lessonNumber: lesson.lessonNumber,
      titleEn: lesson.titleEn,
      titleAr: lesson.titleAr,
      isPart: lesson.isPart,
      parentTopic: lesson.parentTopic,
      partNumber: lesson.partNumber,
      totalParts: lesson.totalParts,
      processingStatus: lesson.processingStatus,
      durationSeconds: lesson.durationSeconds,
      hasVideo: !!lesson.videoUrl,
      hasAudio: !!lesson.audioUrl,
      quizStatus: quizProgress.status,
      quizScore: quizProgress.score,
    };
  }).filter(Boolean);

  return NextResponse.json({
    chapter: {
      id: chapter.id,
      title: chapter.title,
      subjectName: chapter.subjectName,
      originalFileName: chapter.originalFileName,
      sourceKind: chapter.sourceKind,
      sourceTitle: chapter.sourceTitle,
      sourceLanguage: chapter.sourceLanguage,
      sourceSegmentCount: chapter.sourceSegments.length,
      totalLessons: chapter.totalLessons,
      processingStatus: chapter.processingStatus,
      processingError: chapter.processingError,
      createdAt: chapter.createdAt
    },
    lessons
  }, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
