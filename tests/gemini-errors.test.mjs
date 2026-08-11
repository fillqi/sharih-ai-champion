import assert from "node:assert/strict";
import test from "node:test";
import { getPublicGeminiError } from "../src/lib/utils/gemini-error.ts";

test("daily Gemini quota errors are clear and are not retried", () => {
  const error = new Error(
    JSON.stringify({
      error: {
        code: 429,
        status: "RESOURCE_EXHAUSTED",
        message: "Quota exceeded for GenerateRequestsPerDayPerProjectPerModel-FreeTier",
        details: [{ retryDelay: "1s" }],
      },
    }),
  );

  const result = getPublicGeminiError(error);

  assert.equal(result.code, "gemini_daily_quota");
  assert.equal(result.status, 429);
  assert.equal(result.retryable, false);
  assert.match(result.message, /انتهت حصة Gemini اليومية/);
  assert.doesNotMatch(result.message, /RESOURCE_EXHAUSTED|Quota exceeded/);
});

test("temporary Gemini rate limits include a rounded retry delay", () => {
  const error = Object.assign(new Error("Please retry in 1.681s"), { status: 429 });
  const result = getPublicGeminiError(error);

  assert.equal(result.code, "gemini_rate_limit");
  assert.equal(result.retryable, true);
  assert.equal(result.retryAfterSeconds, 2);
  assert.match(result.message, /انتظر 2 ثانية/);
});

test("unknown provider failures never expose raw error text", () => {
  const result = getPublicGeminiError(new Error("sensitive upstream implementation detail"));

  assert.equal(result.code, "gemini_unknown");
  assert.doesNotMatch(result.message, /sensitive upstream/);
});
