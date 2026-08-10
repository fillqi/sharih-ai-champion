import { v4 as uuidv4 } from "uuid";
import { chaptersStore, lessonsStore, persistStore, quizzesStore } from "../store";
import type {
  Lesson,
  LessonSourceEvidence,
  Quiz,
  StudySourceSegment,
} from "../types";
import { logger } from "../utils/logger";
import { contentGeneratorAgent } from "./content-generator";
import { mediaProducerAgent } from "./media-producer";
import { readerSplitterAgent, type SplitResult } from "./reader-splitter";

const HARD_MAX_LESSONS_PER_UPLOAD = 8;
const DEFAULT_MAX_LESSONS_PER_UPLOAD = 3;

function maxLessonsPerUpload() {
  const configured = Number.parseInt(process.env.SHARIH_MAX_LESSONS?.trim() || "", 10);
  if (!Number.isFinite(configured) || configured < 1) return DEFAULT_MAX_LESSONS_PER_UPLOAD;
  return Math.min(configured, HARD_MAX_LESSONS_PER_UPLOAD);
}

function humanizeProcessingError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/generate_content_free_tier_requests|GenerateRequestsPerDay|requests.?per.?day/i.test(message)) {
    return "وصل مفتاح Gemini إلى حد الطلبات اليومي. الدروس التي اكتملت محفوظة؛ فعّل فوترة Gemini API أو جرّب بعد تجدد الحصة.";
  }
  return message;
}

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function sourceSliceForLesson(
  fullText: string,
  split: SplitResult,
  splitIndex: number,
  splits: SplitResult[],
) {
  const startIndex = fullText.indexOf(split.start_marker);
  const endMarkerIndex = startIndex >= 0
    ? fullText.indexOf(split.end_marker, startIndex)
    : -1;
  const nextStartIndex = splits[splitIndex + 1]
    ? fullText.indexOf(splits[splitIndex + 1].start_marker)
    : -1;

  if (startIndex >= 0) {
    const endIndex = endMarkerIndex >= startIndex
      ? endMarkerIndex + split.end_marker.length
      : nextStartIndex > startIndex
        ? nextStartIndex
        : Math.min(fullText.length, startIndex + 8_000);
    const exactSlice = fullText.slice(startIndex, endIndex).trim();
    if (exactSlice) return exactSlice;
  }

  // Structured-output markers can differ in punctuation. Keep a deterministic
  // source-only fallback instead of inventing demo text.
  const chunkSize = Math.max(1, Math.ceil(fullText.length / Math.max(1, splits.length)));
  const fallbackStart = Math.min(fullText.length, splitIndex * chunkSize);
  const fallbackEnd = Math.min(fullText.length, fallbackStart + chunkSize);
  return fullText.slice(fallbackStart, fallbackEnd).trim();
}

function tokenSet(value: string) {
  return new Set(
    normalizeText(value)
      .toLocaleLowerCase("ar")
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((token) => token.length > 2) ?? [],
  );
}

function overlapScore(sliceTokens: Set<string>, segment: StudySourceSegment) {
  if (sliceTokens.size === 0) return 0;
  const segmentTokens = tokenSet(`${segment.heading} ${segment.text}`);
  let matches = 0;
  for (const token of sliceTokens) {
    if (segmentTokens.has(token)) matches += 1;
  }
  return matches / Math.min(sliceTokens.size, Math.max(1, segmentTokens.size));
}

function evidenceForLesson(
  segments: StudySourceSegment[],
  split: SplitResult,
  lessonTextSlice: string,
): LessonSourceEvidence[] {
  if (segments.length === 0) return [];

  const startSegment = segments.findIndex((segment) =>
    normalizeText(segment.text).includes(normalizeText(split.start_marker)),
  );
  const endSegment = segments.findIndex((segment, index) =>
    index >= Math.max(0, startSegment) &&
    normalizeText(segment.text).includes(normalizeText(split.end_marker)),
  );

  let selected: StudySourceSegment[];
  if (startSegment >= 0) {
    const lastIndex = endSegment >= startSegment
      ? endSegment
      : Math.min(segments.length - 1, startSegment + 2);
    selected = segments.slice(startSegment, lastIndex + 1);
  } else {
    const sliceTokens = tokenSet(lessonTextSlice);
    selected = segments
      .map((segment, index) => ({ segment, index, score: overlapScore(sliceTokens, segment) }))
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, 3)
      .sort((a, b) => a.index - b.index)
      .map((candidate) => candidate.segment);
  }

  return selected.map((segment) => ({
    heading: segment.heading,
    excerpt: normalizeText(segment.text).slice(0, 280),
    sourceRef: segment.sourceRef,
  }));
}

export async function processChapter(chapterId: string) {
  const chapter = chaptersStore.get(chapterId);
  if (!chapter) throw new Error(`Chapter ${chapterId} not found`);

  try {
    chapter.processingStatus = "splitting";
    chapter.processingError = null;
    await persistStore();
    logger.info("Orchestrator", `Splitting real source for chapter ${chapterId}`);

    const allSplits = await readerSplitterAgent(chapter.extractedText);
    const lessonLimit = maxLessonsPerUpload();
    const splits = allSplits.slice(0, lessonLimit);
    if (allSplits.length > lessonLimit) {
      logger.warn(
        "Orchestrator",
        `Capped ${allSplits.length} generated lessons to ${lessonLimit} for this MVP run`,
      );
    }
    if (splits.length === 0) throw new Error("لم يتم العثور على وحدات دراسية واضحة في المصدر");

    const lessonWork = splits.map((split, index) => {
      const lessonTextSlice = sourceSliceForLesson(chapter.extractedText, split, index, splits);
      if (!lessonTextSlice) {
        throw new Error(`تعذّر ربط الدرس ${index + 1} بمحتوى المصدر`);
      }

      const lesson: Lesson = {
        id: uuidv4(),
        chapterId: chapter.id,
        lessonNumber: index + 1,
        titleEn: split.title_en,
        titleAr: split.title_ar,
        isPart: split.is_part,
        parentTopic: split.parent_topic,
        partNumber: split.part_number,
        totalParts: split.total_parts,
        lessonTextAr: "",
        videoScript: "",
        videoUrl: null,
        audioUrl: null,
        audioProvider: null,
        sceneConfig: [],
        sourceEvidence: evidenceForLesson(chapter.sourceSegments, split, lessonTextSlice),
        processingStatus: "pending",
        durationSeconds: null,
        createdAt: Date.now(),
      };

      return { lesson, lessonTextSlice };
    });

    for (const { lesson } of lessonWork) lessonsStore.set(lesson.id, lesson);
    chapter.lessonIds = lessonWork.map(({ lesson }) => lesson.id);
    chapter.totalLessons = lessonWork.length;
    chapter.processingStatus = "processing";
    await persistStore();

    let completedLessons = 0;
    const failedLessonTitles: string[] = [];

    for (const { lesson, lessonTextSlice } of lessonWork) {
      try {
        await processSingleLesson(lesson, lessonTextSlice);
        completedLessons += 1;
        if (completedLessons === 1) chapter.processingStatus = "partial_ready";
        await persistStore();
      } catch (error) {
        failedLessonTitles.push(lesson.titleAr);
        logger.error("Orchestrator", `Lesson ${lesson.id} failed`, error);
      }
    }

    if (completedLessons === 0) {
      throw new Error("تعذّر إنشاء أي درس من المصدر المرفوع");
    }

    if (failedLessonTitles.length > 0) {
      chapter.processingStatus = "partial_ready";
      chapter.processingError = `تعذّر تجهيز ${failedLessonTitles.length} درس: ${failedLessonTitles.join("، ")}`;
    } else {
      chapter.processingStatus = "complete";
    }
    await persistStore();
    logger.info(
      "Orchestrator",
      `Chapter ${chapterId} ready (${completedLessons}/${lessonWork.length} lessons)`,
    );
  } catch (error) {
    chapter.processingStatus = "failed";
    chapter.processingError = humanizeProcessingError(error);
    await persistStore();
    logger.error("Orchestrator", `Chapter ${chapterId} processing failed`, error);
  }
}

async function processSingleLesson(lesson: Lesson, lessonTextSlice: string) {
  try {
    lesson.processingStatus = "generating_content";
    const content = await contentGeneratorAgent(lessonTextSlice);

    lesson.lessonTextAr = content.lesson_text_ar;
    lesson.videoScript = content.video_script;
    lesson.sceneConfig = content.scene_config;

    const quiz: Quiz = {
      id: uuidv4(),
      lessonId: lesson.id,
      questions: content.quiz_questions,
    };
    quizzesStore.set(lesson.id, quiz);

    lesson.processingStatus = "rendering_media";
    const media = await mediaProducerAgent(
      lesson.id,
      lesson.videoScript,
      lesson.sceneConfig,
    );
    lesson.audioUrl = media.audioUrl;
    lesson.videoUrl = media.videoUrl;
    lesson.processingStatus = "complete";
  } catch (error) {
    lesson.processingStatus = "failed";
    throw error;
  }
}
