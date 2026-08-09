import type { QuizConfidence } from "../types";
import {
  callGeminiWithRetry,
  MINIMAL_THINKING_CONFIG,
  parseGeminiJson,
} from "../utils/gemini";
import { logger } from "../utils/logger";

interface RemediationInput {
  lessonText: string;
  concept: string;
  learningObjective: string;
  questionText: string;
  selectedAnswer: string;
  correctAnswer: string;
  confidence: QuizConfidence;
  isCorrect: boolean;
  baseExplanation: string;
}

export interface RemediationResult {
  remediationAr: string;
  adaptationReasonAr: string;
}

const remediationSchema = {
  type: "object",
  properties: {
    remediationAr: { type: "string" },
    adaptationReasonAr: { type: "string" },
  },
  required: ["remediationAr", "adaptationReasonAr"],
  additionalProperties: false,
} as const;

/** Builds feedback for the observed gap rather than repeating one explanation. */
export async function generateAdaptiveRemediation(
  input: RemediationInput,
): Promise<RemediationResult> {
  const prompt = `
You are Sharih, a friendly Saudi Arabic tutor. Personalize a short remediation
for this student's exact answer and confidence. Use ONLY facts in the lesson
excerpt. Do not mention being an AI and do not introduce outside facts.

Adaptation rules:
- confident + wrong: identify and gently correct the likely misconception.
- uncertain + correct: reinforce the reasoning so the student becomes certain.
- guessed + correct: teach the reasoning instead of praising the guess.
- wrong + uncertain/guessed: rebuild the concept in two short steps.

Return structured data in Saudi Arabic:
- remediationAr: 60-120 words, directly addressing the student's gap.
- adaptationReasonAr: one short transparent sentence telling the student why
  the next explanation/question is changing.

Concept: ${input.concept}
Learning objective: ${input.learningObjective}
Question: ${input.questionText}
Student answer: ${input.selectedAnswer}
Correct answer: ${input.correctAnswer}
Was correct: ${input.isCorrect}
Confidence: ${input.confidence}
Base explanation: ${input.baseExplanation}

Lesson excerpt:
${input.lessonText.slice(0, 10_000)}
  `;

  try {
    const response = await callGeminiWithRetry({
      contents: prompt,
      config: {
        temperature: 0.3,
        maxOutputTokens: 2_048,
        thinkingConfig: MINIMAL_THINKING_CONFIG,
        responseMimeType: "application/json",
        responseJsonSchema: remediationSchema,
      },
    });

    return parseGeminiJson<RemediationResult>(response.text, "adaptive remediation");
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown Gemini error";
    logger.warn("Adaptive_Remediation", `Falling back to the base explanation: ${detail}`);
    return {
      remediationAr: input.baseExplanation,
      adaptationReasonAr: input.isCorrect
        ? "بنرفع مستوى السؤال الجاي حسب فهمك وثقتك."
        : "بنركّز السؤال الجاي على نفس المفهوم عشان نقفل الفجوة.",
    };
  }
}
