import type { QuizAttempt } from "./types";

export const LESSON_PASSING_SCORE = 60;

export type LessonQuizStatus = "not_started" | "needs_review" | "completed";

export interface LessonQuizProgress {
  status: LessonQuizStatus;
  score: number | null;
}

type AttemptProgress = Pick<QuizAttempt, "completed" | "score">;

export function isLessonPassingScore(score: number) {
  return score >= LESSON_PASSING_SCORE;
}

export function getLessonQuizProgress(
  attempts: readonly AttemptProgress[],
): LessonQuizProgress {
  const completedScores = attempts
    .filter((attempt) => attempt.completed)
    .map((attempt) => attempt.score);

  if (completedScores.length === 0) {
    return { status: "not_started", score: null };
  }

  const bestScore = Math.max(...completedScores);

  return {
    status: isLessonPassingScore(bestScore) ? "completed" : "needs_review",
    score: bestScore,
  };
}
