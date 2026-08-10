import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import {
  evaluateAdaptiveQuiz,
  normalizeConfidence,
  normalizeQuizQuestions,
  toPublicQuestion,
  type AdaptiveQuizQuestion,
} from "@/lib/adaptive";
import { generateAdaptiveRemediation } from "@/lib/agents/remediation";
import { lessonsStore, persistStore, quizAttemptsStore, quizzesStore } from "@/lib/store";
import type { QuizAnswer, QuizAttempt } from "@/lib/types";

type RouteContext = { params: Promise<{ lessonId: string }> };

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function validateQuiz(questions: AdaptiveQuizQuestion[]): string | null {
  if (questions.length === 0) return "Quiz has no questions";

  const invalidQuestion = questions.find(
    (question) =>
      !question.correctAnswer ||
      question.options.length < 2 ||
      !question.options.includes(question.correctAnswer),
  );

  return invalidQuestion ? `Question ${invalidQuestion.id} cannot be graded` : null;
}

function parseAnswers(
  value: unknown,
  questions: AdaptiveQuizQuestion[],
  now: number,
): { answers: QuizAnswer[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) {
    return { error: "At least one answer is required" };
  }

  const questionById = new Map(questions.map((question) => [question.id, question]));
  const answersByQuestion = new Map<string, QuizAnswer>();

  for (let index = 0; index < value.length; index += 1) {
    const rawAnswer = value[index];
    if (rawAnswer === null || typeof rawAnswer !== "object") {
      return { error: `Answer ${index + 1} is invalid` };
    }

    const record = rawAnswer as Record<string, unknown>;
    // Index fallback keeps older clients compatible while all new attempts use stable IDs.
    const questionId =
      typeof record.questionId === "string" && record.questionId.trim()
        ? record.questionId.trim()
        : questions[index]?.id;
    const question = questionId ? questionById.get(questionId) : undefined;
    if (!question) return { error: `Answer ${index + 1} references an unknown question` };

    const confidence = normalizeConfidence(record.confidence);
    if (!confidence) return { error: `Answer ${index + 1} has an invalid confidence value` };

    if (typeof record.selectedAnswer !== "string") {
      return { error: `Answer ${index + 1} has no selected option` };
    }

    const selectedAnswer = question.options.find((option) => option === record.selectedAnswer);
    if (!selectedAnswer) return { error: `Answer ${index + 1} is not one of the available options` };

    answersByQuestion.set(question.id, {
      questionId: question.id,
      selectedAnswer,
      confidence,
      answeredAt: now,
    });
  }

  return {
    answers: questions
      .map((question) => answersByQuestion.get(question.id))
      .filter((answer): answer is QuizAnswer => Boolean(answer)),
  };
}

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const { lessonId } = await params;
  const quiz = quizzesStore.get(lessonId);
  if (!quiz) return json({ error: "Quiz not found" }, 404);

  const questions = normalizeQuizQuestions(lessonId, quiz.questions);
  const quizError = validateQuiz(questions);
  if (quizError) return json({ error: quizError }, 422);

  const initialEvaluation = evaluateAdaptiveQuiz(questions, []);

  // Explanations and answers stay server-side until the student submits that question.
  return json({
    questions: questions.map(toPublicQuestion),
    nextTarget: initialEvaluation.nextTarget,
    weakConcepts: initialEvaluation.weakConcepts,
  });
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { lessonId } = await params;
    const quiz = quizzesStore.get(lessonId);
    if (!quiz) return json({ error: "Quiz not found" }, 404);

    const questions = normalizeQuizQuestions(lessonId, quiz.questions);
    const quizError = validateQuiz(questions);
    if (quizError) return json({ error: quizError }, 422);

    const body: unknown = await request.json();
    if (body === null || typeof body !== "object") return json({ error: "Invalid request body" }, 400);
    const record = body as Record<string, unknown>;
    const now = Date.now();
    const parsedAnswers = parseAnswers(record.answers, questions, now);
    if ("error" in parsedAnswers) return json({ error: parsedAnswers.error }, 400);

    const visitorId =
      typeof record.visitorId === "string" && record.visitorId.trim()
        ? record.visitorId.trim().slice(0, 160)
        : "anonymous";
    const requestedAttemptId =
      typeof record.attemptId === "string" && record.attemptId.trim()
        ? record.attemptId.trim()
        : null;
    const existingAttempt = requestedAttemptId ? quizAttemptsStore.get(requestedAttemptId) : undefined;

    if (
      existingAttempt &&
      (existingAttempt.lessonId !== lessonId || existingAttempt.visitorId !== visitorId)
    ) {
      return json({ error: "Attempt does not belong to this lesson and visitor" }, 409);
    }

    const answerByQuestion = new Map(
      (existingAttempt?.answers ?? []).map((answer) => [answer.questionId, answer]),
    );
    for (const answer of parsedAnswers.answers) answerByQuestion.set(answer.questionId, answer);

    const mergedAnswers = questions
      .map((question) => answerByQuestion.get(question.id))
      .filter((answer): answer is QuizAnswer => Boolean(answer));
    const evaluation = evaluateAdaptiveQuiz(questions, mergedAnswers);
    const attemptId = existingAttempt?.id ?? uuidv4();
    const attempt: QuizAttempt = {
      id: attemptId,
      visitorId,
      lessonId,
      answers: mergedAnswers,
      score: evaluation.score,
      passed: evaluation.passed,
      strongTopics: evaluation.strongTopics,
      weakTopics: evaluation.weakConcepts,
      weakConcepts: evaluation.weakConcepts,
      mastery: evaluation.mastery,
      nextTarget: evaluation.nextTarget,
      completed: evaluation.completed,
      attemptedAt: existingAttempt?.attemptedAt ?? now,
      updatedAt: now,
    };

    // The same attempt is updated after every answered question and finalized
    // automatically once all questions have a valid answer.
    quizAttemptsStore.set(attemptId, attempt);
    await persistStore();

    const currentQuestionId =
      typeof record.currentQuestionId === "string"
        ? record.currentQuestionId
        : parsedAnswers.answers.at(-1)?.questionId;
    const feedback = evaluation.questionResults.find(
      (result) => result.questionId === currentQuestionId,
    );
    const currentQuestion = questions.find((question) => question.id === currentQuestionId);
    const lesson = lessonsStore.get(lessonId);
    const shouldPersonalize = Boolean(
      feedback &&
      currentQuestion &&
      lesson &&
      (!feedback.isCorrect || feedback.confidence !== "confident"),
    );
    const remediation = shouldPersonalize && feedback && currentQuestion && lesson
      ? await generateAdaptiveRemediation({
          lessonText: lesson.lessonTextAr,
          concept: currentQuestion.concept,
          learningObjective: currentQuestion.learningObjective,
          questionText: currentQuestion.questionText,
          selectedAnswer: feedback.selectedAnswer,
          correctAnswer: feedback.correctAnswer,
          confidence: feedback.confidence,
          isCorrect: feedback.isCorrect,
          baseExplanation: feedback.explanationAr,
        })
      : feedback
        ? {
            remediationAr: feedback.explanationAr,
            adaptationReasonAr: "إجابتك الواثقة تخلّينا نرفع التحدي في السؤال الجاي.",
          }
        : null;

    return json({
      attemptId,
      chapterId: lesson?.chapterId ?? null,
      score: evaluation.score,
      passed: evaluation.passed,
      completed: evaluation.completed,
      answeredCount: evaluation.answeredCount,
      totalQuestions: evaluation.totalQuestions,
      feedback: feedback && remediation ? { ...feedback, ...remediation } : null,
      strongTopics: evaluation.strongTopics,
      weakTopics: evaluation.weakConcepts,
      weakConcepts: evaluation.weakConcepts,
      mastery: evaluation.mastery,
      nextTarget: evaluation.nextTarget,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unable to grade quiz";
    return json({ error: message }, 500);
  }
}
