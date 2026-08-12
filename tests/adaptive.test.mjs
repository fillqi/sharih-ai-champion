import assert from "node:assert/strict";
import test from "node:test";
import {
  evaluateAdaptiveQuiz,
  normalizeQuizQuestions,
  toPublicQuestion,
} from "../src/lib/adaptive.ts";
import {
  getLessonQuizProgress,
  isLessonPassingScore,
  LESSON_PASSING_SCORE,
} from "../src/lib/quiz-policy.ts";

const rawQuestions = [
  {
    id: "fractions-easy",
    questionText: "ما معنى توحيد المقامات؟",
    questionType: "mcq",
    options: ["جعل المقامات متساوية", "جمع البسط فقط", "حذف المقام", "ضرب الناتج"],
    correctAnswer: "جعل المقامات متساوية",
    explanationAr: "نوحّد المقامات قبل جمع الكسور المختلفة.",
    concept: "جمع الكسور",
    difficulty: "easy",
    learningObjective: "يفهم سبب توحيد المقامات",
  },
  {
    id: "fractions-medium",
    questionText: "أي خطوة تسبق جمع كسرين مختلفي المقام؟",
    questionType: "mcq",
    options: ["توحيد المقامات", "جمع المقامات", "حذف البسط", "تقريب الكسر"],
    correctAnswer: "توحيد المقامات",
    explanationAr: "نحوّل الكسرين إلى مقام مشترك أولًا.",
    concept: "جمع الكسور",
    difficulty: "medium",
    learningObjective: "يطبق توحيد المقامات",
  },
  {
    id: "decimals-hard",
    questionText: "ما أفضل طريقة لمقارنة عددين عشريين؟",
    questionType: "mcq",
    options: ["محاذاة المنازل", "حذف الفاصلة", "جمع العددين", "تغيير الإشارة"],
    correctAnswer: "محاذاة المنازل",
    explanationAr: "نقارن المنازل المتناظرة بعد محاذاة الفاصلة.",
    concept: "الأعداد العشرية",
    difficulty: "hard",
    learningObjective: "يقارن الأعداد العشرية",
  },
];

test("public questions never expose answer keys or explanations", () => {
  const normalized = normalizeQuizQuestions("lesson-1", rawQuestions);
  const publicQuestion = toPublicQuestion(normalized[0]);

  assert.equal("correctAnswer" in publicQuestion, false);
  assert.equal("explanationAr" in publicQuestion, false);
  assert.equal(publicQuestion.concept, "جمع الكسور");
  assert.equal(publicQuestion.difficulty, "easy");
});

test("a confident mistake targets another question for the same weak concept", () => {
  const questions = normalizeQuizQuestions("lesson-1", rawQuestions);
  const result = evaluateAdaptiveQuiz(questions, [
    {
      questionId: "fractions-easy",
      selectedAnswer: "جمع البسط فقط",
      confidence: "confident",
      answeredAt: 1,
    },
  ]);

  assert.deepEqual(result.weakConcepts, ["جمع الكسور"]);
  assert.equal(result.nextTarget?.nextQuestionId, "fractions-medium");
  assert.equal(result.nextTarget?.reason, "reinforce_weak_concept");
});

test("confidence changes mastery evidence even when the selected answer is correct", () => {
  const questions = normalizeQuizQuestions("lesson-1", rawQuestions);
  const confident = evaluateAdaptiveQuiz(questions, [
    {
      questionId: "fractions-easy",
      selectedAnswer: "جعل المقامات متساوية",
      confidence: "confident",
      answeredAt: 1,
    },
  ]);
  const guessed = evaluateAdaptiveQuiz(questions, [
    {
      questionId: "fractions-easy",
      selectedAnswer: "جعل المقامات متساوية",
      confidence: "guessed",
      answeredAt: 1,
    },
  ]);

  assert.ok(confident.mastery[0].score > guessed.mastery[0].score);
  assert.equal(confident.score, guessed.score);
});

test("mastery moves to an unassessed concept before repeating an easy question", () => {
  const questions = normalizeQuizQuestions("lesson-1", rawQuestions);
  const result = evaluateAdaptiveQuiz(questions, [
    {
      questionId: "fractions-easy",
      selectedAnswer: "جعل المقامات متساوية",
      confidence: "confident",
      answeredAt: 1,
    },
    {
      questionId: "fractions-medium",
      selectedAnswer: "توحيد المقامات",
      confidence: "confident",
      answeredAt: 2,
    },
  ]);

  assert.equal(result.mastery[0].score >= 80, true);
  assert.equal(result.nextTarget?.nextQuestionId, "decimals-hard");
  assert.equal(result.nextTarget?.concept, "الأعداد العشرية");
  assert.equal(result.nextTarget?.reason, "build_foundation");
});

test("lesson completion uses a 60 percent passing threshold", () => {
  assert.equal(LESSON_PASSING_SCORE, 60);
  assert.equal(isLessonPassingScore(59), false);
  assert.equal(isLessonPassingScore(60), true);

  const questions = normalizeQuizQuestions("lesson-1", rawQuestions);
  const passingAttempt = evaluateAdaptiveQuiz(
    questions,
    questions.map((question, index) => ({
      questionId: question.id,
      selectedAnswer: index < 2 ? question.correctAnswer : question.options.find((option) => option !== question.correctAnswer),
      confidence: "confident",
      answeredAt: index + 1,
    })),
  );
  const failingAttempt = evaluateAdaptiveQuiz(
    questions,
    questions.map((question, index) => ({
      questionId: question.id,
      selectedAnswer: index === 0 ? question.correctAnswer : question.options.find((option) => option !== question.correctAnswer),
      confidence: "confident",
      answeredAt: index + 1,
    })),
  );

  assert.equal(passingAttempt.score, 67);
  assert.equal(passingAttempt.passed, true);
  assert.equal(failingAttempt.score, 33);
  assert.equal(failingAttempt.passed, false);
});

test("learning-path progress keeps a lesson complete after any passing attempt", () => {
  assert.deepEqual(getLessonQuizProgress([]), { status: "not_started", score: null });
  assert.deepEqual(
    getLessonQuizProgress([
      { completed: false, score: 100 },
      { completed: true, score: 40 },
    ]),
    { status: "needs_review", score: 40 },
  );
  assert.deepEqual(
    getLessonQuizProgress([
      { completed: true, score: 40 },
      { completed: true, score: 80 },
      { completed: true, score: 20 },
    ]),
    { status: "completed", score: 80 },
  );
});
