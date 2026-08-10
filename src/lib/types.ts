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

export interface LessonSourceEvidence {
  heading: string;
  excerpt: string;
  sourceRef: StudySourceReference;
}

export interface Chapter {
  id: string;
  title: string;
  subjectName: string;
  originalFileName: string;
  extractedText: string;
  sourceKind: "pdf" | "audio";
  sourceTitle: string;
  sourceLanguage: string;
  sourceSegments: StudySourceSegment[];
  totalLessons: number;
  processingStatus: "uploading" | "extracting" | "splitting" | "processing" | "partial_ready" | "complete" | "failed";
  processingError: string | null;
  lessonIds: string[];
  createdAt: number;
}

export interface Lesson {
  id: string;
  chapterId: string;
  lessonNumber: number;
  titleEn: string;
  titleAr: string;
  isPart: boolean;
  parentTopic: string | null;
  partNumber: number | null;
  totalParts: number | null;
  lessonTextAr: string;
  videoScript: string;
  videoUrl: string | null;
  audioUrl: string | null;
  audioProvider?: "gemini" | "elevenlabs" | null;
  sceneConfig: SceneConfig[];
  sourceEvidence: LessonSourceEvidence[];
  processingStatus: "pending" | "generating_content" | "rendering_media" | "complete" | "failed";
  durationSeconds: number | null;
  createdAt: number;
}

export interface Quiz {
  id: string;
  lessonId: string;
  questions: QuizQuestion[];
}

export type QuizConfidence = "confident" | "uncertain" | "guessed";

export type QuizDifficulty = "easy" | "medium" | "hard";

export interface QuizQuestion {
  id?: string;
  questionText: string;
  questionType: "mcq" | "true_false";
  options: string[];
  correctAnswer: string;
  explanationAr: string;
  concept?: string;
  difficulty?: QuizDifficulty;
  learningObjective?: string;
}

export interface PublicQuizQuestion {
  id: string;
  questionText: string;
  questionType: "mcq" | "true_false";
  options: string[];
  concept: string;
  difficulty: QuizDifficulty;
}

export interface QuizAnswer {
  questionId: string;
  selectedAnswer: string;
  confidence: QuizConfidence;
  answeredAt: number;
}

export interface ConceptMastery {
  concept: string;
  score: number;
  answeredCount: number;
  correctCount: number;
}

export interface AdaptiveTarget {
  concept: string;
  difficulty: QuizDifficulty;
  nextQuestionId: string;
  reason: "build_foundation" | "reinforce_weak_concept" | "increase_challenge";
}

export interface QuizAttempt {
  id: string;
  visitorId: string;
  lessonId: string;
  answers: QuizAnswer[];
  score: number;
  passed: boolean;
  strongTopics: string[];
  weakTopics: string[];
  weakConcepts: string[];
  mastery: ConceptMastery[];
  nextTarget: AdaptiveTarget | null;
  completed: boolean;
  attemptedAt: number;
  updatedAt: number;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export type SceneConfig = DefaultSceneConfig;

// This represents the dynamic types of scenes the AI can request
export interface DefaultSceneConfig {
  type: "title" | "bullets" | "definition" | "comparison" | "flowchart" | "example" | "summary" | "quiz_intro" | string;
  [key: string]: unknown;
}
