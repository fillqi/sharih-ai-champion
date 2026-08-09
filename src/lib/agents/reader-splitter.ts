import {
  callGeminiWithRetry,
  MINIMAL_THINKING_CONFIG,
  parseGeminiJson,
} from '../utils/gemini';
import { logger } from '../utils/logger';

export interface SplitResult {
  title_en: string;
  title_ar: string;
  is_part: boolean;
  parent_topic: string | null;
  part_number: number | null;
  total_parts: number | null;
  start_marker: string;
  end_marker: string;
}

const splitResultSchema = {
  type: "array",
  minItems: 1,
  items: {
    type: "object",
    properties: {
      title_en: { type: "string" },
      title_ar: { type: "string" },
      is_part: { type: "boolean" },
      parent_topic: {
        anyOf: [{ type: "string" }, { type: "null" }],
      },
      part_number: {
        anyOf: [{ type: "integer", minimum: 1 }, { type: "null" }],
      },
      total_parts: {
        anyOf: [{ type: "integer", minimum: 1 }, { type: "null" }],
      },
      start_marker: { type: "string" },
      end_marker: { type: "string" },
    },
    required: [
      "title_en",
      "title_ar",
      "is_part",
      "parent_topic",
      "part_number",
      "total_parts",
      "start_marker",
      "end_marker",
    ],
    additionalProperties: false,
  },
} as const;

export async function readerSplitterAgent(fullText: string): Promise<SplitResult[]> {
  logger.info('Agent_ReaderSplitter', 'Starting text analysis and splitting...');

  const prompt = `
You are an expert educational designer. Analyze the following chapter text and split it into logical lessons ordered by pedagogical flow.
Rules:
1. Each lesson covers one coherent concept.
2. If a topic requires more than 5 minutes to explain, split it into parts (is_part: true).
3. Return no more than 8 lessons. Prioritize the concepts a student must understand and keep source coverage in order.
4. Each result must follow the supplied response schema exactly.
5. Each object MUST have: title_en, title_ar, is_part, parent_topic, part_number, total_parts, start_marker (a unique exact 10-15 word phrase copied verbatim from the original text where it starts), end_marker (a unique exact 10-15 word phrase copied verbatim from the original text where it ends).
6. Markers must appear in the source exactly and the lessons together must cover the source in order without invented material.

Text to analyze:
${fullText}
  `;

  try {
    const response = await callGeminiWithRetry({
      contents: prompt,
      config: {
        maxOutputTokens: 8192,
        temperature: 0.2,
        thinkingConfig: MINIMAL_THINKING_CONFIG,
        responseMimeType: 'application/json',
        responseJsonSchema: splitResultSchema,
      },
    });

    const parsed = parseGeminiJson<SplitResult[]>(response.text, 'lesson splitting');
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('Gemini returned no lesson splits');
    }

    logger.info('Agent_ReaderSplitter', `Successfully identified ${parsed.length} lessons`);
    return parsed;
  } catch (error) {
    logger.error('Agent_ReaderSplitter', 'Failed to split chapter', error);
    throw error;
  }
}
