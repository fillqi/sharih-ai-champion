export type GeminiPublicErrorCode =
  | "gemini_daily_quota"
  | "gemini_rate_limit"
  | "gemini_not_configured"
  | "gemini_invalid_key"
  | "gemini_model_unavailable"
  | "gemini_unavailable"
  | "gemini_network"
  | "gemini_unknown";

export interface GeminiPublicError {
  code: GeminiPublicErrorCode;
  message: string;
  retryable: boolean;
  status: number;
  retryAfterSeconds?: number;
}

function getErrorText(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === "string") return error;

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function getErrorStatus(error: unknown): number | undefined {
  if (typeof error === "object" && error !== null) {
    for (const field of ["status", "code"] as const) {
      if (!(field in error)) continue;
      const value = (error as Record<string, unknown>)[field];
      if (typeof value === "number") return value;
      if (typeof value === "string" && /^\d{3}$/.test(value)) return Number(value);
    }
  }

  const codeMatch = getErrorText(error).match(/"code"\s*:\s*(\d{3})/i);
  return codeMatch ? Number(codeMatch[1]) : undefined;
}

function getRetryAfterSeconds(text: string): number | undefined {
  const match = text.match(
    /(?:"retryDelay"\s*:\s*"|retry(?:\s+in|\s+after)?\s*)(\d+(?:\.\d+)?)\s*s/i,
  );
  if (!match) return undefined;
  return Math.max(1, Math.ceil(Number(match[1])));
}

export function getPublicGeminiError(error: unknown): GeminiPublicError {
  const text = getErrorText(error);
  const status = getErrorStatus(error);
  const retryAfterSeconds = getRetryAfterSeconds(text);

  if (text.includes("GEMINI_API_KEY is not configured")) {
    return {
      code: "gemini_not_configured",
      message: "مفتاح Gemini غير مضاف إلى الخادم. أضفه في ملف .env.local ثم أعد تشغيل الخادم.",
      retryable: false,
      status: 500,
    };
  }

  if (/API_KEY_INVALID|API key not valid|invalid api key/i.test(text)) {
    return {
      code: "gemini_invalid_key",
      message: "مفتاح Gemini غير صالح أو لا يملك صلاحية للمشروع. راجع المفتاح في Google AI Studio.",
      retryable: false,
      status: 401,
    };
  }

  if (/model.+(?:not found|not available|unsupported)|NOT_FOUND.+model/i.test(text)) {
    return {
      code: "gemini_model_unavailable",
      message: "نموذج Gemini المحدد غير متاح لهذا المفتاح. راجع GEMINI_MODEL في ملف .env.local.",
      retryable: false,
      status: 400,
    };
  }

  const isDailyQuota =
    status === 429 &&
    /GenerateRequestsPerDay|PerDayPerProject|free_tier_requests|daily quota/i.test(text);

  if (isDailyQuota) {
    return {
      code: "gemini_daily_quota",
      message:
        "انتهت حصة Gemini اليومية لهذا المشروع. فعّل الفوترة أو انتظر تجدد الحصة ثم حاول مرة أخرى. تغيير المفتاح داخل المشروع نفسه لن يغيّر الحصة.",
      retryable: false,
      status: 429,
    };
  }

  if (status === 429 || /RESOURCE_EXHAUSTED|rate limit/i.test(text)) {
    const waitMessage = retryAfterSeconds
      ? ` انتظر ${retryAfterSeconds} ثانية ثم حاول مرة أخرى.`
      : " انتظر قليلًا ثم حاول مرة أخرى.";
    return {
      code: "gemini_rate_limit",
      message: `وصلنا إلى حد الطلبات المؤقت في Gemini.${waitMessage}`,
      retryable: true,
      status: 429,
      ...(retryAfterSeconds ? { retryAfterSeconds } : {}),
    };
  }

  if (/fetch failed|ECONNRESET|ENOTFOUND|network|socket/i.test(text)) {
    return {
      code: "gemini_network",
      message: "تعذّر الاتصال بخدمة Gemini. تحقق من الإنترنت ثم حاول مرة أخرى.",
      retryable: true,
      status: 503,
    };
  }

  if (status !== undefined && status >= 500) {
    return {
      code: "gemini_unavailable",
      message: "خدمة Gemini غير متاحة مؤقتًا. حاول مرة أخرى بعد قليل.",
      retryable: true,
      status: 503,
    };
  }

  return {
    code: "gemini_unknown",
    message: "تعذّرت معالجة الملف عبر Gemini. حاول مجددًا، وإذا تكرر الخطأ راجع إعدادات المفتاح والحصة.",
    retryable: false,
    status: 500,
  };
}

export function isRetryableGeminiError(error: unknown): boolean {
  const status = getErrorStatus(error);
  const publicError = getPublicGeminiError(error);
  if (publicError.code === "gemini_daily_quota") return false;
  return (
    status === 408 ||
    status === 409 ||
    (status === 429 && publicError.retryable) ||
    (status !== undefined && status >= 500)
  );
}
