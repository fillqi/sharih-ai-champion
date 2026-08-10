import type {
  AdaptiveTarget,
  ConceptMastery,
  PublicQuizQuestion,
  QuizAnswer,
  QuizConfidence,
  QuizDifficulty,
} from "@/lib/types";
import { isLessonPassingScore } from "./quiz-policy.ts";

export interface AdaptiveQuizQuestion extends PublicQuizQuestion {
  correctAnswer: string;
  explanationAr: string;
  learningObjective: string;
}

export interface AdaptiveQuestionResult {
  questionId: string;
  selectedAnswer: string;
  confidence: QuizConfidence;
  isCorrect: boolean;
  correctAnswer: string;
  explanationAr: string;
  concept: string;
  difficulty: QuizDifficulty;
}

export interface AdaptiveEvaluation {
  score: number;
  passed: boolean;
  completed: boolean;
  answeredCount: number;
  totalQuestions: number;
  strongTopics: string[];
  weakConcepts: string[];
  mastery: ConceptMastery[];
  nextTarget: AdaptiveTarget | null;
  questionResults: AdaptiveQuestionResult[];
}

const CONFIDENCE_ALIASES: Record<string, QuizConfidence> = {
  confident: "confident",
  sure: "confident",
  uncertain: "uncertain",
  unsure: "uncertain",
  guessed: "guessed",
  guess: "guessed",
};

const DIFFICULTY_RANK: Record<QuizDifficulty, number> = {
  easy: 0,
  medium: 1,
  hard: 2,
};

const CONCEPT_STOP_WORDS = new Set([
  "ما",
  "ماذا",
  "ماهي",
  "هي",
  "هو",
  "هل",
  "كيف",
  "لماذا",
  "متى",
  "أين",
  "من",
  "كم",
  "أي",
  "في",
  "على",
  "إلى",
  "عن",
  "مع",
  "بين",
  "هذه",
  "هذا",
  "التي",
  "الذي",
  "يعتبر",
  "تعتبر",
  "الرئيسية",
  "الأساسي",
  "الأساسية",
  "استخدام",
  "the",
  "what",
  "why",
  "how",
  "when",
  "where",
  "which",
  "is",
  "are",
]);

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function firstString(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function deriveConcept(questionText: string, index: number): string {
  const tokens = questionText.match(/[\p{L}\p{N}+#]+/gu) ?? [];
  const meaningfulTokens = tokens.filter((token) => {
    const normalized = token.toLocaleLowerCase("ar");
    return token.length > 1 && !CONCEPT_STOP_WORDS.has(normalized);
  });

  // English technical terms are often the clearest concept label in Arabic lessons.
  const latinTerms = meaningfulTokens.filter((token) => /[A-Za-z]/.test(token));
  const selected = latinTerms.length > 0 ? latinTerms.slice(0, 2) : meaningfulTokens.slice(0, 3);

  return selected.join(" ") || `المفهوم ${index + 1}`;
}

function inferDifficulty(
  record: Record<string, unknown>,
  questionType: "mcq" | "true_false",
  index: number,
  totalQuestions: number,
): QuizDifficulty {
  const explicitDifficulty = firstString(record, ["difficulty", "level"]).toLowerCase();
  if (explicitDifficulty === "easy" || explicitDifficulty === "medium" || explicitDifficulty === "hard") {
    return explicitDifficulty;
  }

  if (questionType === "true_false" || index === 0) return "easy";
  return index >= Math.ceil((totalQuestions * 2) / 3) ? "hard" : "medium";
}

export function normalizeConfidence(value: unknown): QuizConfidence | null {
  if (typeof value !== "string") return null;
  return CONFIDENCE_ALIASES[value.trim().toLowerCase()] ?? null;
}

export function normalizeQuizQuestions(
  lessonId: string,
  rawQuestions: readonly unknown[],
): AdaptiveQuizQuestion[] {
  return rawQuestions.map((rawQuestion, index) => {
    const record = asRecord(rawQuestion);
    const questionText =
      firstString(record, ["questionText", "question_text", "question"]) || `سؤال ${index + 1}`;
    const rawQuestionType = firstString(record, ["questionType", "question_type"]);
    const questionType = rawQuestionType === "true_false" ? "true_false" : "mcq";
    const optionsValue = record.options ?? record.choices;
    const options = Array.isArray(optionsValue)
      ? optionsValue.filter((option): option is string => typeof option === "string")
      : [];
    const explicitConcept = firstString(record, [
      "concept",
      "topic",
      "skill",
      "learningObjective",
      "learning_objective",
    ]);
    const concept = explicitConcept || deriveConcept(questionText, index);

    return {
      id: firstString(record, ["id", "questionId", "question_id"]) || `${lessonId}:q${index + 1}`,
      questionText,
      questionType,
      options,
      correctAnswer: firstString(record, ["correctAnswer", "correct_answer", "answer"]),
      explanationAr: firstString(record, ["explanationAr", "explanation_ar", "explanation"]),
      concept,
      difficulty: inferDifficulty(record, questionType, index, rawQuestions.length),
      learningObjective:
        firstString(record, ["learningObjective", "learning_objective"]) || concept,
    };
  });
}

export function toPublicQuestion(question: AdaptiveQuizQuestion): PublicQuizQuestion {
  return {
    id: question.id,
    questionText: question.questionText,
    questionType: question.questionType,
    options: question.options,
    concept: question.concept,
    difficulty: question.difficulty,
  };
}

function evidenceForAnswer(isCorrect: boolean, confidence: QuizConfidence): { value: number; weight: number } {
  if (confidence === "confident") {
    return { value: isCorrect ? 100 : 0, weight: 1 };
  }

  if (confidence === "uncertain") {
    return { value: isCorrect ? 78 : 22, weight: 0.75 };
  }

  // A correct guess is weak evidence of mastery, while a wrong guess is not
  // treated as strongly as a confident misconception.
  return { value: isCorrect ? 58 : 42, weight: 0.5 };
}

function targetDifficulty(masteryScore: number): QuizDifficulty {
  if (masteryScore < 45) return "easy";
  if (masteryScore < 75) return "medium";
  return "hard";
}

function selectNextTarget(
  questions: AdaptiveQuizQuestion[],
  answeredQuestionIds: Set<string>,
  mastery: ConceptMastery[],
): AdaptiveTarget | null {
  const unanswered = questions.filter((question) => !answeredQuestionIds.has(question.id));
  if (unanswered.length === 0) return null;

  if (mastery.length === 0) {
    const firstQuestion = [...unanswered].sort(
      (a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty],
    )[0];

    return {
      concept: firstQuestion.concept,
      difficulty: firstQuestion.difficulty,
      nextQuestionId: firstQuestion.id,
      reason: "build_foundation",
    };
  }

  const weakMastery = mastery.filter((item) => item.score < 70);
  if (weakMastery.length > 0) {
    const weakestConcept = weakMastery[0];
    const desiredDifficulty = targetDifficulty(weakestConcept.score);
    const weakConceptNames = new Set(weakMastery.map((item) => item.concept));
    const rankedCandidates = unanswered
      .map((question, originalIndex) => {
        const conceptPenalty =
          question.concept === weakestConcept.concept
            ? 0
            : weakConceptNames.has(question.concept)
              ? 1
              : 3;
        const difficultyPenalty = Math.abs(
          DIFFICULTY_RANK[question.difficulty] - DIFFICULTY_RANK[desiredDifficulty],
        );

        return {
          question,
          originalIndex,
          rank: conceptPenalty * 10 + difficultyPenalty,
        };
      })
      .sort((a, b) => a.rank - b.rank || a.originalIndex - b.originalIndex);

    const nextQuestion = rankedCandidates[0].question;
    return {
      concept: nextQuestion.concept,
      difficulty: nextQuestion.difficulty,
      nextQuestionId: nextQuestion.id,
      reason:
        nextQuestion.concept === weakestConcept.concept
          ? "reinforce_weak_concept"
          : "build_foundation",
    };
  }

  const assessedConcepts = new Set(mastery.map((item) => item.concept));
  const unassessedQuestion = unanswered
    .filter((question) => !assessedConcepts.has(question.concept))
    .sort((a, b) => DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty])[0];

  if (unassessedQuestion) {
    return {
      concept: unassessedQuestion.concept,
      difficulty: unassessedQuestion.difficulty,
      nextQuestionId: unassessedQuestion.id,
      reason: "build_foundation",
    };
  }

  const averageMastery = mastery.reduce((sum, item) => sum + item.score, 0) / mastery.length;
  const desiredDifficulty = targetDifficulty(averageMastery);
  const nextQuestion = unanswered
    .map((question, originalIndex) => {
      const difficultyPenalty = Math.abs(
        DIFFICULTY_RANK[question.difficulty] - DIFFICULTY_RANK[desiredDifficulty],
      );

      return {
        question,
        originalIndex,
        rank: difficultyPenalty,
      };
    })
    .sort((a, b) => a.rank - b.rank || a.originalIndex - b.originalIndex)[0].question;

  return {
    concept: nextQuestion.concept,
    difficulty: nextQuestion.difficulty,
    nextQuestionId: nextQuestion.id,
    reason: averageMastery >= 80 ? "increase_challenge" : "build_foundation",
  };
}

export function evaluateAdaptiveQuiz(
  questions: AdaptiveQuizQuestion[],
  submittedAnswers: QuizAnswer[],
): AdaptiveEvaluation {
  const questionById = new Map(questions.map((question) => [question.id, question]));
  const latestAnswerByQuestion = new Map<string, QuizAnswer>();

  for (const answer of submittedAnswers) {
    if (questionById.has(answer.questionId)) latestAnswerByQuestion.set(answer.questionId, answer);
  }

  const questionResults: AdaptiveQuestionResult[] = [];
  const masteryAccumulators = new Map<
    string,
    { weightedEvidence: number; totalWeight: number; answeredCount: number; correctCount: number }
  >();

  for (const question of questions) {
    const answer = latestAnswerByQuestion.get(question.id);
    if (!answer) continue;

    const isCorrect = answer.selectedAnswer === question.correctAnswer;
    const evidence = evidenceForAnswer(isCorrect, answer.confidence);
    const accumulator = masteryAccumulators.get(question.concept) ?? {
      // A small neutral prior prevents a single uncertain answer from claiming mastery.
      weightedEvidence: 25,
      totalWeight: 0.5,
      answeredCount: 0,
      correctCount: 0,
    };

    accumulator.weightedEvidence += evidence.value * evidence.weight;
    accumulator.totalWeight += evidence.weight;
    accumulator.answeredCount += 1;
    if (isCorrect) accumulator.correctCount += 1;
    masteryAccumulators.set(question.concept, accumulator);

    questionResults.push({
      questionId: question.id,
      selectedAnswer: answer.selectedAnswer,
      confidence: answer.confidence,
      isCorrect,
      correctAnswer: question.correctAnswer,
      explanationAr: question.explanationAr,
      concept: question.concept,
      difficulty: question.difficulty,
    });
  }

  const mastery = [...masteryAccumulators.entries()]
    .map(([concept, value]): ConceptMastery => ({
      concept,
      score: Math.round(value.weightedEvidence / value.totalWeight),
      answeredCount: value.answeredCount,
      correctCount: value.correctCount,
    }))
    .sort((a, b) => a.score - b.score || a.concept.localeCompare(b.concept, "ar"));

  const answeredCount = latestAnswerByQuestion.size;
  const correctCount = questionResults.filter((result) => result.isCorrect).length;
  const score = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const completed = questions.length > 0 && answeredCount === questions.length;
  const weakConcepts = mastery.filter((item) => item.score < 70).map((item) => item.concept);
  const strongTopics = mastery.filter((item) => item.score >= 80).map((item) => item.concept);

  return {
    score,
    passed: completed && isLessonPassingScore(score),
    completed,
    answeredCount,
    totalQuestions: questions.length,
    strongTopics,
    weakConcepts,
    mastery,
    nextTarget: selectNextTarget(questions, new Set(latestAnswerByQuestion.keys()), mastery),
    questionResults,
  };
}
