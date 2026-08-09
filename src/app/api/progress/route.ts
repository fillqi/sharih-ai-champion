import { NextRequest, NextResponse } from "next/server";
import { quizAttemptsStore } from "@/lib/store";

export async function GET(request: NextRequest) {
  const visitorId = request.nextUrl.searchParams.get("visitorId")?.trim();
  if (!visitorId) {
    return NextResponse.json({ error: "visitorId is required" }, { status: 400 });
  }

  const attempts = [...quizAttemptsStore.values()]
    .filter((attempt) => attempt.visitorId === visitorId)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const completedAttempts = attempts.filter((attempt) => attempt.completed);
  const averageScore = completedAttempts.length > 0
    ? Math.round(
        completedAttempts.reduce((sum, attempt) => sum + attempt.score, 0) /
        completedAttempts.length,
      )
    : 0;

  const latestMasteryByConcept = new Map<string, number>();
  for (const attempt of attempts) {
    for (const mastery of attempt.mastery) {
      if (!latestMasteryByConcept.has(mastery.concept)) {
        latestMasteryByConcept.set(mastery.concept, mastery.score);
      }
    }
  }

  const mastery = [...latestMasteryByConcept.entries()]
    .map(([concept, score]) => ({ concept, score }))
    .sort((a, b) => a.score - b.score || a.concept.localeCompare(b.concept, "ar"));

  return NextResponse.json(
    {
      attemptCount: attempts.length,
      completedAttemptCount: completedAttempts.length,
      averageScore,
      masteredConceptCount: mastery.filter((item) => item.score >= 80).length,
      weakConceptCount: mastery.filter((item) => item.score < 70).length,
      mastery,
      lastAttemptAt: attempts[0]?.updatedAt ?? null,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
