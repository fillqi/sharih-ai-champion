import {
  FileState,
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
  type Part,
} from "@google/genai";
import { logger } from "./logger";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";
const DEFAULT_RETRIES = 3;
const INLINE_FILE_LIMIT_BYTES = 15 * 1024 * 1024;
const FILE_PROCESSING_POLL_MILLISECONDS = 2_000;
const FILE_PROCESSING_MAX_POLLS = 60;

export const MINIMAL_THINKING_CONFIG = {
  thinkingLevel: ThinkingLevel.MINIMAL,
} as const;

type GeminiRequest = Omit<GenerateContentParameters, "model"> & {
  model?: string;
};

let geminiClient: GoogleGenAI | null = null;

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add it to the server environment before using Gemini.",
    );
  }
  return apiKey;
}

export function getGeminiClient(): GoogleGenAI {
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey: getGeminiApiKey() });
  }
  return geminiClient;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }

  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function isDailyQuotaExhausted(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /generate_content_free_tier_requests|GenerateRequestsPerDay|requests.?per.?day/i.test(message);
}

function isRetryableGeminiError(error: unknown): boolean {
  if (isDailyQuotaExhausted(error)) return false;
  const status = getErrorStatus(error);
  return status === 408 || status === 409 || status === 429 || (status !== undefined && status >= 500);
}

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function normalizeGeminiJsonText(text: string | undefined): string {
  let json = text?.trim() || "";
  if (json.startsWith("```")) {
    json = json.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  }
  return json;
}

function isCompleteJsonResponse(text: string | undefined): boolean {
  const json = normalizeGeminiJsonText(text);
  if (!json) return false;

  try {
    JSON.parse(json);
    return true;
  } catch {
    return false;
  }
}

/**
 * Calls Gemini from the server with bounded exponential backoff for transient
 * API failures. The model can be overridden with GEMINI_MODEL without changing
 * application code.
 */
export async function callGeminiWithRetry(
  request: GeminiRequest,
  retries = DEFAULT_RETRIES,
): Promise<GenerateContentResponse> {
  const { model = getGeminiModel(), ...parameters } = request;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await getGeminiClient().models.generateContent({
        ...parameters,
        model,
      });

      if (
        parameters.config?.responseMimeType === "application/json" &&
        !isCompleteJsonResponse(response.text)
      ) {
        if (attempt === retries) {
          throw new Error(
            `Gemini returned incomplete structured JSON after ${retries} attempts`,
          );
        }

        const backoffMilliseconds = 2 ** attempt * 1_000;
        logger.warn(
          "Gemini_JSON",
          `Incomplete structured response. Retrying in ${backoffMilliseconds}ms (${attempt}/${retries})`,
        );
        await sleep(backoffMilliseconds);
        continue;
      }

      return response;
    } catch (error) {
      if (!isRetryableGeminiError(error) || attempt === retries) {
        logger.error(
          "Gemini_API",
          `Request failed permanently after ${attempt} attempt(s)`,
          error,
        );
        throw error;
      }

      const backoffMilliseconds = 2 ** attempt * 1_000;
      logger.warn(
        "Gemini_API",
        `Transient API failure. Retrying in ${backoffMilliseconds}ms (${attempt}/${retries})`,
      );
      await sleep(backoffMilliseconds);
    }
  }

  throw new Error("Gemini request exhausted without a response");
}

/**
 * Opens a Gemini stream with retry handling for errors that happen before the
 * first chunk is returned. Mid-stream failures are left to the caller so text
 * is never duplicated by replaying a partially emitted answer.
 */
export async function streamGeminiWithRetry(
  request: GeminiRequest,
  retries = DEFAULT_RETRIES,
): Promise<AsyncGenerator<GenerateContentResponse>> {
  const { model = getGeminiModel(), ...parameters } = request;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await getGeminiClient().models.generateContentStream({
        ...parameters,
        model,
      });
    } catch (error) {
      if (!isRetryableGeminiError(error) || attempt === retries) {
        logger.error(
          "Gemini_API",
          `Streaming request failed permanently after ${attempt} attempt(s)`,
          error,
        );
        throw error;
      }

      const backoffMilliseconds = 2 ** attempt * 1_000;
      logger.warn(
        "Gemini_API",
        `Transient streaming failure. Retrying in ${backoffMilliseconds}ms (${attempt}/${retries})`,
      );
      await sleep(backoffMilliseconds);
    }
  }

  throw new Error("Gemini streaming request exhausted without a response");
}

/** Handles defensive parsing if a provider response ever includes JSON fences. */
export function parseGeminiJson<T>(text: string | undefined, context: string): T {
  if (!text?.trim()) {
    throw new Error(`Gemini returned no text for ${context}`);
  }

  const json = normalizeGeminiJsonText(text);

  try {
    return JSON.parse(json) as T;
  } catch (error) {
    logger.error("Gemini_JSON", `Invalid structured response for ${context}`, error);
    throw new Error(`Gemini returned invalid structured data for ${context}`, {
      cause: error,
    });
  }
}

export type StudySourceReference =
  | {
      type: "page";
      page: number;
      label: string;
    }
  | {
      type: "timestamp";
      startSeconds: number;
      endSeconds: number;
      label: string;
    };

export interface StudySourceSegment {
  heading: string;
  text: string;
  sourceRef: StudySourceReference;
}

export interface StudyFileAnalysis {
  title: string;
  language: string;
  text: string;
  sourceSegments: StudySourceSegment[];
  fileName: string;
  mimeType: string;
}

export interface AnalyzeStudyFileInput {
  buffer: Buffer | Uint8Array;
  mimeType: string;
  fileName: string;
}

interface GeminiStudyFileAnalysis {
  title: string;
  language: string;
  text: string;
  sourceSegments: StudySourceSegment[];
}

const studyFileAnalysisBaseSchema = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "A concise title inferred faithfully from the study material.",
    },
    language: {
      type: "string",
      description: "The primary language of the material, such as Arabic or English.",
    },
    text: {
      type: "string",
      description: "A faithful, well ordered transcription/extraction of the complete study content.",
    },
  },
  required: ["title", "language", "text", "sourceSegments"],
} as const;

function sourceSegmentsSchema(mediaType: "document" | "audio") {
  const sourceRefSchema =
    mediaType === "document"
      ? {
          type: "object",
          properties: {
            type: { type: "string", enum: ["page"] },
            page: { type: "integer", minimum: 1 },
            label: { type: "string", description: "Arabic page label, e.g. صفحة 4" },
          },
          required: ["type", "page", "label"],
          additionalProperties: false,
        }
      : {
          type: "object",
          properties: {
            type: { type: "string", enum: ["timestamp"] },
            startSeconds: { type: "number", minimum: 0 },
            endSeconds: { type: "number", minimum: 0 },
            label: { type: "string", description: "Timestamp range formatted as MM:SS–MM:SS" },
          },
          required: ["type", "startSeconds", "endSeconds", "label"],
          additionalProperties: false,
        };

  return {
    type: "array",
    minItems: 1,
    items: {
      type: "object",
      properties: {
        heading: { type: "string" },
        text: { type: "string" },
        sourceRef: sourceRefSchema,
      },
      required: ["heading", "text", "sourceRef"],
      additionalProperties: false,
    },
  };
}

/**
 * Sends a PDF or audio recording directly to Gemini's multimodal model. The
 * returned chunks preserve provenance through page numbers or timestamps so
 * downstream lessons can cite the uploaded material rather than hallucinating.
 */
export async function analyzeStudyFile({
  buffer,
  mimeType,
  fileName,
}: AnalyzeStudyFileInput): Promise<StudyFileAnalysis> {
  const normalizedMimeType = mimeType.trim().toLowerCase();
  const mediaType =
    normalizedMimeType === "application/pdf"
      ? "document"
      : normalizedMimeType.startsWith("audio/")
        ? "audio"
        : null;

  if (!mediaType) {
    throw new Error(`Unsupported study file type: ${mimeType}`);
  }
  if (buffer.byteLength === 0) {
    throw new Error("The uploaded study file is empty");
  }

  const prompt =
    mediaType === "document"
      ? `Analyze the attached PDF named "${fileName}" as source material for an Arabic learning assistant. Extract its study content faithfully in reading order. Split it into coherent source segments and attach the exact PDF page number to every segment. Preserve formulas, definitions, examples, headings, and important table content. Do not add knowledge that is not present in the file.`
      : `Analyze and transcribe the attached lecture audio named "${fileName}" as source material for an Arabic learning assistant. Preserve the teaching content faithfully and in chronological order. Split it into coherent source segments and attach accurate start and end timestamps in seconds to every segment. Do not add knowledge that is not present in the recording.`;

  const client = getGeminiClient();
  let uploadedFileName: string | null = null;

  try {
    let studyFilePart: Part;

    if (buffer.byteLength < INLINE_FILE_LIMIT_BYTES) {
      studyFilePart = {
        inlineData: {
          data: Buffer.from(buffer).toString("base64"),
          mimeType: normalizedMimeType,
        },
      };
    } else {
      // Copy into a standalone ArrayBuffer so Blob never retains a larger
      // pooled Node.js Buffer and no temporary local file is needed.
      const arrayBuffer = new ArrayBuffer(buffer.byteLength);
      new Uint8Array(arrayBuffer).set(buffer);
      const uploaded = await client.files.upload({
        file: new Blob([arrayBuffer], { type: normalizedMimeType }),
        config: {
          mimeType: normalizedMimeType,
          displayName: fileName,
        },
      });

      if (!uploaded.name) {
        throw new Error("Gemini Files API did not return a file name");
      }
      uploadedFileName = uploaded.name;

      let readyFile = uploaded;
      for (
        let poll = 0;
        readyFile.state === FileState.PROCESSING && poll < FILE_PROCESSING_MAX_POLLS;
        poll += 1
      ) {
        await sleep(FILE_PROCESSING_POLL_MILLISECONDS);
        readyFile = await client.files.get({ name: uploadedFileName });
      }

      if (readyFile.state === FileState.FAILED) {
        throw new Error(
          `Gemini failed to process ${fileName}: ${readyFile.error?.message || "unknown file processing error"}`,
        );
      }
      if (readyFile.state === FileState.PROCESSING) {
        throw new Error(`Gemini timed out while processing ${fileName}`);
      }
      if (!readyFile.uri) {
        throw new Error("Gemini Files API did not return a usable file URI");
      }

      studyFilePart = {
        fileData: {
          fileUri: readyFile.uri,
          mimeType: readyFile.mimeType || normalizedMimeType,
        },
      };
    }

    const response = await callGeminiWithRetry({
      contents: [
        {
          role: "user",
          parts: [studyFilePart, { text: prompt }],
        },
      ],
      config: {
        temperature: 0.1,
        maxOutputTokens: 16_384,
        thinkingConfig: MINIMAL_THINKING_CONFIG,
        responseMimeType: "application/json",
        responseJsonSchema: {
          ...studyFileAnalysisBaseSchema,
          properties: {
            ...studyFileAnalysisBaseSchema.properties,
            sourceSegments: sourceSegmentsSchema(mediaType),
          },
          additionalProperties: false,
        },
      },
    });

    const analysis = parseGeminiJson<GeminiStudyFileAnalysis>(
      response.text,
      `study file ${fileName}`,
    );

    return {
      ...analysis,
      fileName,
      mimeType: normalizedMimeType,
    };
  } finally {
    if (uploadedFileName) {
      try {
        await client.files.delete({ name: uploadedFileName });
      } catch (error) {
        logger.warn(
          "Gemini_Files",
          `Could not delete temporary Gemini file ${uploadedFileName}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }
}
