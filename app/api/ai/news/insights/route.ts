import { NextResponse } from "next/server";
import { isLocale, type Locale } from "@/i18n/config";
import { getDictionary, translate } from "@/i18n/get-dictionary";
import {
  AiNewsInsightsServerError,
  getAiNewsInsights,
} from "@/lib/ai-news-analysis/insights-supabase";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(code: AppErrorCode, locale: Locale, status: number) {
  const dictionary = getDictionary(locale);
  return NextResponse.json(
    { ok: false, code, message: translate(dictionary, ERROR_TRANSLATION_KEYS[code]) },
    { status },
  );
}

export async function GET(request: Request) {
  const rawLocale = new URL(request.url).searchParams.get("locale");
  if (!isLocale(rawLocale)) {
    return errorResponse("INVALID_AI_INSIGHTS_REQUEST", "en-US", 400);
  }

  try {
    const insights = await getAiNewsInsights(rawLocale);
    return NextResponse.json({ ok: true, insights });
  } catch (error) {
    if (error instanceof AiNewsInsightsServerError && error.code === "UNAUTHORIZED") {
      return errorResponse("UNAUTHORIZED", rawLocale, 401);
    }
    return errorResponse("AI_NEWS_INSIGHTS_LOAD_FAILED", rawLocale, 500);
  }
}
