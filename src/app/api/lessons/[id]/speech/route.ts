import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { lessonsStore, persistStore } from "@/lib/store";
import { generateSpeech as generateElevenLabsSpeech } from "@/lib/utils/elevenlabs";
import { generateGeminiSpeech } from "@/lib/utils/gemini-tts";
import { logger } from "@/lib/utils/logger";

export const maxDuration = 60;

interface SpeechPayload {
  audioUrl: string;
  provider: "gemini" | "elevenlabs";
}

const globalForSpeech = globalThis as unknown as {
  speechJobs?: Map<string, Promise<SpeechPayload>>;
};

const speechJobs = globalForSpeech.speechJobs ?? (globalForSpeech.speechJobs = new Map());

async function existingAudioIsReadable(audioUrl: string | null): Promise<boolean> {
  if (!audioUrl?.startsWith("/uploads/audio/")) return false;
  try {
    await fs.access(path.join(process.cwd(), "public", audioUrl.slice(1)));
    return true;
  } catch {
    return false;
  }
}

async function createSpeech(lessonId: string): Promise<SpeechPayload> {
  const lesson = lessonsStore.get(lessonId);
  if (!lesson) throw new Error("الدرس غير موجود");

  if (await existingAudioIsReadable(lesson.audioUrl)) {
    return {
      audioUrl: lesson.audioUrl as string,
      provider: lesson.audioProvider || "gemini",
    };
  }

  const narration = lesson.videoScript?.trim() || lesson.lessonTextAr?.trim();
  if (!narration) throw new Error("لم يكتمل نص الشرح الصوتي بعد");

  const geminiPath = path.join(process.cwd(), "public", "uploads", "audio", `${lesson.id}.wav`);
  try {
    await generateGeminiSpeech(narration, geminiPath);
    lesson.audioUrl = `/uploads/audio/${lesson.id}.wav`;
    lesson.audioProvider = "gemini";
    await persistStore();
    return { audioUrl: lesson.audioUrl, provider: "gemini" };
  } catch (error) {
    logger.warn(
      "Speech_API",
      `Gemini TTS unavailable: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const elevenLabsPath = path.join(process.cwd(), "public", "uploads", "audio", `${lesson.id}.mp3`);
  const generatedByElevenLabs = await generateElevenLabsSpeech(narration, elevenLabsPath);
  if (generatedByElevenLabs) {
    lesson.audioUrl = `/uploads/audio/${lesson.id}.mp3`;
    lesson.audioProvider = "elevenlabs";
    await persistStore();
    return { audioUrl: lesson.audioUrl, provider: "elevenlabs" };
  }

  throw new Error("تعذر تجهيز صوت شارح الآن");
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!lessonsStore.has(id)) {
    return NextResponse.json({ error: "الدرس غير موجود" }, { status: 404 });
  }

  let job = speechJobs.get(id);
  if (!job) {
    job = createSpeech(id).finally(() => speechJobs.delete(id));
    speechJobs.set(id, job);
  }

  try {
    const payload = await job;
    return NextResponse.json(payload, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    logger.error("Speech_API", `Could not generate speech for lesson ${id}`, error);
    return NextResponse.json(
      {
        error: "تعذر تجهيز صوت شارح الآن. تأكد من حصة Gemini أو إعدادات مزود الصوت ثم حاول مرة ثانية.",
      },
      { status: 503 },
    );
  }
}
