import {
  callGeminiWithRetry,
  MINIMAL_THINKING_CONFIG,
  parseGeminiJson,
} from '../utils/gemini';
import { logger } from '../utils/logger';
import { SceneConfig, QuizQuestion } from '../types';

export interface ContentGenerationResult {
  lesson_text_ar: string;
  video_script: string;
  scene_config: SceneConfig[];
  quiz_questions: QuizQuestion[];
}

const stringListSchema = {
  type: "array",
  items: { type: "string" },
} as const;

const labelledListSchema = {
  type: "array",
  items: {
    type: "array",
    minItems: 3,
    maxItems: 3,
    items: { type: "string" },
  },
} as const;

const contentGenerationSchema = {
  type: "object",
  properties: {
    lesson_text_ar: { type: "string" },
    video_script: { type: "string" },
    scene_config: {
      type: "array",
      minItems: 3,
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "title",
              "bullets",
              "definition",
              "comparison",
              "flowchart",
              "example",
              "summary",
              "quiz_intro",
            ],
          },
          title: { type: "string" },
          subtitle: { type: "string" },
          text: { type: "string" },
          description: { type: "string" },
          term: { type: "string" },
          definition: { type: "string" },
          example: { type: "string" },
          bullets: labelledListSchema,
          steps: labelledListSchema,
          points: stringListSchema,
          scenario_steps: stringListSchema,
          left_title: { type: "string" },
          left_points: stringListSchema,
          right_title: { type: "string" },
          right_points: stringListSchema,
          key_points: stringListSchema,
        },
        required: ["type"],
        additionalProperties: false,
      },
    },
    quiz_questions: {
      type: "array",
      minItems: 5,
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          questionText: { type: "string" },
          questionType: { type: "string", enum: ["mcq", "true_false"] },
          options: {
            type: "array",
            minItems: 2,
            maxItems: 4,
            items: { type: "string" },
          },
          correctAnswer: { type: "string" },
          explanationAr: { type: "string" },
          concept: { type: "string" },
          difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
          learningObjective: { type: "string" },
        },
        required: [
          "questionText",
          "questionType",
          "options",
          "correctAnswer",
          "explanationAr",
          "concept",
          "difficulty",
          "learningObjective",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["lesson_text_ar", "video_script", "scene_config", "quiz_questions"],
  additionalProperties: false,
} as const;

export async function contentGeneratorAgent(lessonTextSlice: string): Promise<ContentGenerationResult> {
  logger.info('Agent_ContentGenerator', 'Generating Saudi dialect explanation, script, scenes, and quizzes...');

  const prompt = `
You are a friendly Saudi university tutor helping a student friend.
Rewrite the following lesson text to be engaging.

Requirements:
1. Write everything in Saudi dialect Arabic.
2. Ground every scientific, historical, numerical, or location claim in the supplied lesson text. Source fidelity is more important than length or entertainment.
3. Do not add any example, named place, object, property, stage, definition, or claim that is not explicitly present in the supplied text. Keep the Saudi character in the friendly wording and transitions only, never in new lesson content.
4. Return data that follows the supplied response schema with these exact keys:
- lesson_text_ar: Clear lesson explanation in Saudi dialect with section headings. Aim for 250-500 words, but use fewer words when the source is short; never pad with outside information.
- video_script: Narration script opening with a greeting like "هلا والله...". Written exactly as spoken.
- scene_config: JSON array of Manim scene configs. Must have 'type'. Available types: title, bullets, definition, comparison, flowchart, example, summary, quiz_intro. Every lesson must start with 'title' and end with 'summary' then 'quiz_intro'.
CRITICAL SCENE CONFIG RULES:
- bullets MUST be an array of arrays exactly like this: [["English term", "الشرح بالعربي", "emoji"]]
- steps MUST be an array of arrays exactly like this: [["Step name", "اسم الخطوة", "emoji"]]
- scenario_steps MUST be an array of strings: ["الخطوة الأولى", "الخطوة الثانية"]
- left_points and right_points MUST be an array of strings: ["Point 1", "Point 2"]
- key_points MUST be an array of strings

EXAMPLE SCENE CONFIG:
[
  { "type": "title", "title": "مقدمة الدرس", "subtitle": "التفكير التصميمي" },
  { "type": "bullets", "title": "النقاط الرئيسية", "bullets": [["Empathy", "التعاطف مع المستخدم", "🤝"], ["Ideation", "توليد الأفكار", "💡"]] },
  { "type": "flowchart", "title": "خطوات العمل", "steps": [["Research", "البحث", "🔍"], ["Design", "التصميم", "🎨"]] },
  { "type": "comparison", "title": "مقارنة سريعة", "left_title": "التقليدي", "left_points": ["بطيء", "مكلف"], "right_title": "الحديث", "right_points": ["سريع", "مرن"] },
  { "type": "summary", "title": "الخلاصة", "key_points": ["التعاطف أساس التصميم", "التجربة أهم من الشكل"] }
]
- quiz_questions: Array of 5-8 question objects { questionText (Arabic), questionType ("mcq" or "true_false"), options (array of strings, 4 for mcq, 2 for true_false), correctAnswer, explanationAr (Saudi dialect explanation), concept, difficulty ("easy", "medium", or "hard"), learningObjective }. Give correctAnswer exactly matching an option string.
  - Use a short, stable Arabic concept label. Repeat the exact same concept label for at least two questions about each central concept so the adaptive engine can reinforce a real gap.
  - Mix difficulty levels and test understanding/application, not wording recall alone.
5. Use only facts present in the lesson text. Do not invent claims.
6. Questions must test different concepts and explanations must teach why the answer is correct.

Lesson Text:
${lessonTextSlice}
  `;

  try {
    const response = await callGeminiWithRetry({
      contents: prompt,
      config: {
        maxOutputTokens: 16_384,
        temperature: 0.4,
        thinkingConfig: MINIMAL_THINKING_CONFIG,
        responseMimeType: 'application/json',
        responseJsonSchema: contentGenerationSchema,
      },
    });

    const parsed = parseGeminiJson<ContentGenerationResult>(
      response.text,
      'lesson content generation',
    );

    if (
      !parsed.lesson_text_ar ||
      !parsed.video_script ||
      !Array.isArray(parsed.scene_config) ||
      !Array.isArray(parsed.quiz_questions)
    ) {
      throw new Error('Gemini returned incomplete lesson content');
    }

    return parsed;
  } catch (error) {
    logger.error('Agent_ContentGenerator', 'Failed to generate content', error);
    throw error;
  }
}
