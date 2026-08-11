import { after, NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { chaptersStore, persistStore } from "@/lib/store";
import { processChapter } from "@/lib/agents/pipeline";
import { analyzeStudyFile, getPublicGeminiError } from "@/lib/utils/gemini";
import { logger } from "@/lib/utils/logger";
import { Chapter } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_FILE_SIZE = 50 * 1024 * 1024;

const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  flac: "audio/flac",
};

const NORMALIZED_MIME_TYPES: Record<string, string> = {
  "application/pdf": "application/pdf",
  "audio/mpeg": "audio/mpeg",
  "audio/mp3": "audio/mpeg",
  "audio/wav": "audio/wav",
  "audio/x-wav": "audio/wav",
  "audio/mp4": "audio/mp4",
  "audio/x-m4a": "audio/mp4",
  "audio/aac": "audio/aac",
  "audio/ogg": "audio/ogg",
  "audio/flac": "audio/flac",
  "audio/x-flac": "audio/flac",
};

function resolveStudyFileMimeType(file: File) {
  const normalizedBrowserType = NORMALIZED_MIME_TYPES[file.type.toLowerCase()];
  if (normalizedBrowserType) return normalizedBrowserType;

  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  return MIME_BY_EXTENSION[extension] || null;
}

export async function POST(req: NextRequest) {
  let chapterId: string | null = null;

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const chapterTitle = formData.get("chapterTitle");
    const subjectName = formData.get("subjectName");

    if (
      !(file instanceof File) ||
      typeof chapterTitle !== "string" ||
      typeof subjectName !== "string" ||
      !chapterTitle.trim() ||
      !subjectName.trim()
    ) {
      return NextResponse.json(
        { error: "أكمل اسم المادة واسم الفصل واختر ملفًا" },
        { status: 400 },
      );
    }

    const mimeType = resolveStudyFileMimeType(file);
    if (!mimeType) {
      return NextResponse.json(
        { error: "الصيغة غير مدعومة. ارفع PDF أو MP3/WAV/M4A/AAC/OGG/FLAC" },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "الملف فارغ" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "حجم الملف أكبر من ٥٠ ميجابايت" },
        { status: 413 },
      );
    }

    chapterId = uuidv4();
    const sourceKind = mimeType === "application/pdf" ? "pdf" : "audio";
    const chapter: Chapter = {
      id: chapterId,
      title: chapterTitle.trim(),
      subjectName: subjectName.trim(),
      originalFileName: file.name,
      extractedText: "",
      sourceKind,
      sourceTitle: "",
      sourceLanguage: "",
      sourceSegments: [],
      totalLessons: 0,
      processingStatus: "extracting",
      processingError: null,
      lessonIds: [],
      createdAt: Date.now(),
    };

    chaptersStore.set(chapterId, chapter);
    await persistStore();
    logger.info(
      "UploadAPI",
      `Analyzing ${file.name} (${file.size} bytes, ${mimeType}) with Gemini`,
    );

    const analysis = await analyzeStudyFile({
      buffer: Buffer.from(await file.arrayBuffer()),
      mimeType,
      fileName: file.name,
    });

    if (!analysis.text.trim() || analysis.sourceSegments.length === 0) {
      throw new Error("لم يستطع Gemini استخراج محتوى دراسي واضح من الملف");
    }

    chapter.extractedText = analysis.text.trim();
    chapter.sourceTitle = analysis.title;
    chapter.sourceLanguage = analysis.language;
    chapter.sourceSegments = analysis.sourceSegments;
    chapter.processingStatus = "splitting";
    await persistStore();

    after(async () => {
      try {
        await processChapter(chapter.id);
      } catch (error) {
        logger.error("UploadAPI", `Processing failed for ${chapter.id}`, error);
      }
    });

    return NextResponse.json(
      {
        chapterId,
        source: {
          kind: sourceKind,
          title: analysis.title,
          segmentCount: analysis.sourceSegments.length,
        },
      },
      { status: 202 },
    );
  } catch (error) {
    if (chapterId) {
      chaptersStore.delete(chapterId);
      await persistStore();
    }
    logger.error("UploadAPI", "Upload failed", error);
    const publicError = getPublicGeminiError(error);
    return NextResponse.json(
      {
        error: publicError.message,
        errorCode: publicError.code,
        retryable: publicError.retryable,
        ...(publicError.retryAfterSeconds
          ? { retryAfterSeconds: publicError.retryAfterSeconds }
          : {}),
      },
      { status: publicError.status },
    );
  }
}
