import { promises as fs, readFileSync } from "node:fs";
import path from "node:path";
import type { Chapter, Lesson, Quiz, ChatMessage, QuizAttempt } from "./types";
import { logger } from "./utils/logger";

interface StoreSnapshot {
  version: 1;
  chapters: Array<[string, Chapter]>;
  lessons: Array<[string, Lesson]>;
  quizzes: Array<[string, Quiz]>;
  chatHistory: Array<[string, ChatMessage[]]>;
  quizAttempts: Array<[string, QuizAttempt]>;
}

const STORE_FILE_PATH =
  process.env.SHARIH_DATA_FILE?.trim() ||
  path.join(process.cwd(), ".data", "sharih-store.json");

const globalForStore = globalThis as unknown as {
  chaptersStore?: Map<string, Chapter>;
  lessonsStore?: Map<string, Lesson>;
  quizzesStore?: Map<string, Quiz>;
  chatHistoryStore?: Map<string, ChatMessage[]>;
  quizAttemptsStore?: Map<string, QuizAttempt>;
  storePersistenceLoaded?: boolean;
  storePersistenceQueue?: Promise<void>;
};

export const chaptersStore =
  globalForStore.chaptersStore ?? (globalForStore.chaptersStore = new Map<string, Chapter>());
export const lessonsStore =
  globalForStore.lessonsStore ?? (globalForStore.lessonsStore = new Map<string, Lesson>());
export const quizzesStore =
  globalForStore.quizzesStore ?? (globalForStore.quizzesStore = new Map<string, Quiz>());
export const chatHistoryStore =
  globalForStore.chatHistoryStore ?? (globalForStore.chatHistoryStore = new Map<string, ChatMessage[]>());
export const quizAttemptsStore =
  globalForStore.quizAttemptsStore ?? (globalForStore.quizAttemptsStore = new Map<string, QuizAttempt>());

function isStoreSnapshot(value: unknown): value is StoreSnapshot {
  if (value === null || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    record.version === 1 &&
    Array.isArray(record.chapters) &&
    Array.isArray(record.lessons) &&
    Array.isArray(record.quizzes) &&
    Array.isArray(record.chatHistory) &&
    Array.isArray(record.quizAttempts)
  );
}

function hydrateStoresOnce() {
  if (globalForStore.storePersistenceLoaded) return;
  globalForStore.storePersistenceLoaded = true;

  try {
    const parsed: unknown = JSON.parse(readFileSync(STORE_FILE_PATH, "utf8"));
    if (!isStoreSnapshot(parsed)) {
      throw new Error("صيغة ملف التخزين المحلي غير صالحة");
    }

    chaptersStore.clear();
    lessonsStore.clear();
    quizzesStore.clear();
    chatHistoryStore.clear();
    quizAttemptsStore.clear();

    for (const [key, value] of parsed.chapters) chaptersStore.set(key, value);
    for (const [key, value] of parsed.lessons) lessonsStore.set(key, value);
    for (const [key, value] of parsed.quizzes) quizzesStore.set(key, value);
    for (const [key, value] of parsed.chatHistory) chatHistoryStore.set(key, value);
    for (const [key, value] of parsed.quizAttempts) quizAttemptsStore.set(key, value);

    logger.info(
      "Store",
      `Restored ${chaptersStore.size} chapter(s) and ${quizAttemptsStore.size} quiz attempt(s)`,
    );
  } catch (error) {
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
    if (code !== "ENOENT") {
      logger.warn(
        "Store",
        `Could not restore local data: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}

function createSnapshot(): StoreSnapshot {
  return {
    version: 1,
    chapters: [...chaptersStore.entries()],
    lessons: [...lessonsStore.entries()],
    quizzes: [...quizzesStore.entries()],
    chatHistory: [...chatHistoryStore.entries()],
    quizAttempts: [...quizAttemptsStore.entries()],
  };
}

/**
 * Persists the local demo state serially so hot reloads and normal restarts do
 * not erase uploaded lessons or adaptive attempts. Persistence is best-effort:
 * a read-only deployment can still run the live Gemini flow in memory.
 */
export function persistStore(): Promise<void> {
  const previousWrite = globalForStore.storePersistenceQueue ?? Promise.resolve();
  const nextWrite = previousWrite
    .catch(() => undefined)
    .then(async () => {
      const directory = path.dirname(STORE_FILE_PATH);
      const temporaryPath = `${STORE_FILE_PATH}.${process.pid}.tmp`;
      await fs.mkdir(directory, { recursive: true });
      await fs.writeFile(temporaryPath, JSON.stringify(createSnapshot()), "utf8");
      await fs.rename(temporaryPath, STORE_FILE_PATH);
    })
    .catch((error) => {
      logger.warn(
        "Store",
        `Could not persist local data: ${error instanceof Error ? error.message : String(error)}`,
      );
    });

  globalForStore.storePersistenceQueue = nextWrite;
  return nextWrite;
}

hydrateStoresOnce();
