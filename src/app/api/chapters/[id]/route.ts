import { NextRequest, NextResponse } from "next/server";
import { chaptersStore, lessonsStore, quizAttemptsStore } from "@/lib/store";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const chapter = chaptersStore.get(id);
  const visitorId = req.nextUrl.searchParams.get("visitorId")?.trim();
  
  if (!chapter) {
    return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  }

  const lessons = chapter.lessonIds.map(id => {
    const lesson = lessonsStore.get(id);
    if (!lesson) return null;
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
      completed: visitorId
        ? [...quizAttemptsStore.values()].some(
            (attempt) =>
              attempt.visitorId === visitorId &&
              attempt.lessonId === lesson.id &&
              attempt.completed,
          )
        : false,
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
