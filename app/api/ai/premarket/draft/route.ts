import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE_NAME, type Locale } from "@/i18n/config";
import { getDictionary, translate } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import {
  getPremarketAiErrorStatus,
  normalizePremarketAiError,
  PremarketAiError,
} from "@/lib/premarket-ai/errors";
import {
  parsePremarketAiDraftRequest,
  PremarketAiRequestValidationError,
} from "@/lib/premarket-ai/request";
import { createPremarketAiDraft } from "@/lib/premarket-ai/service";
import { getPacificDate } from "@/lib/pacific-date";

export const runtime = "nodejs";

async function currentLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const saved = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  return isLocale(saved) ? saved : DEFAULT_LOCALE;
}

function errorResponse(error: unknown, locale: Locale) {
  const normalized = normalizePremarketAiError(error);
  const dictionary = getDictionary(locale);
  return NextResponse.json(
    {
      ok: false,
      code: normalized.code,
      message: translate(dictionary, ERROR_TRANSLATION_KEYS[normalized.code]),
    },
    { status: getPremarketAiErrorStatus(normalized.code) },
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
      throw new PremarketAiError("INVALID_PREMARKET_AI_REQUEST");
    }
    let body;
    try {
      body = parsePremarketAiDraftRequest(rawBody, {
        planDate: getPacificDate(),
        locale: fallbackLocale,
      });
    } catch (error) {
      if (error instanceof PremarketAiRequestValidationError) {
        throw new PremarketAiError("INVALID_PREMARKET_AI_REQUEST");
      }
      throw error;
    }
    responseLocale = body.locale;
    return NextResponse.json(await createPremarketAiDraft(body));
  } catch (error) {
    return errorResponse(error, responseLocale);
  }
}
