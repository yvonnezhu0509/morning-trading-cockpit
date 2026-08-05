import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_COOKIE_NAME,
  type Locale,
} from "@/i18n/config";
import { getDictionary, translate } from "@/i18n/get-dictionary";
import { analyzeSingleNewsItem } from "@/lib/ai-news-analysis/analysis-service";
import {
  AiNewsAnalysisError,
  getAiNewsAnalysisErrorStatus,
  normalizeAiNewsAnalysisError,
} from "@/lib/ai-news-analysis/errors";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import type { AiNewsAnalysisLocale } from "@/types/ai-news-analysis";

export const runtime = "nodejs";

type AnalyzeRequestBody = {
  newsItemId: string;
  analysisLocale: AiNewsAnalysisLocale;
  force: boolean;
};

async function currentLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return isLocale(saved) ? saved : DEFAULT_LOCALE;
}

function parseRequestBody(value: unknown, fallbackLocale: Locale): AnalyzeRequestBody {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
  }
  const body = value as Record<string, unknown>;
  const allowedKeys = new Set(["newsItemId", "analysisLocale", "force"]);
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
    throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
  }
  if (typeof body.newsItemId !== "string" || !body.newsItemId.trim()) {
    throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
  }
  if (body.analysisLocale !== undefined && !isLocale(body.analysisLocale)) {
    throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
  }
  if (body.force !== undefined && typeof body.force !== "boolean") {
    throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
  }
  return {
    newsItemId: body.newsItemId.trim(),
    analysisLocale: body.analysisLocale ?? fallbackLocale,
    force: body.force ?? false,
  };
}

function errorResponse(error: unknown, locale: Locale) {
  const normalized = normalizeAiNewsAnalysisError(error);
  const dictionary = getDictionary(locale);
  const message = translate(dictionary, ERROR_TRANSLATION_KEYS[normalized.code]);
  return NextResponse.json(
    { ok: false, code: normalized.code, message },
    { status: getAiNewsAnalysisErrorStatus(normalized.code) },
  );
}

export async function POST(request: Request) {
  const fallbackLocale = await currentLocale();
  let responseLocale = fallbackLocale;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      throw new AiNewsAnalysisError("INVALID_AI_ANALYSIS_REQUEST");
    }
    const body = parseRequestBody(rawBody, fallbackLocale);
    responseLocale = body.analysisLocale;
    const result = await analyzeSingleNewsItem(body);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error, responseLocale);
  }
}
