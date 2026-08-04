import { NextResponse } from "next/server";
import { NewsProviderError } from "@/lib/news/finnhub";
import { runManualNewsScan } from "@/lib/news/news-scan-server";
import { NewsServerError } from "@/lib/news/news-supabase-server";

export const runtime = "nodejs";

function errorStatus(code: string): number {
  if (code === "AUTH_REQUIRED") return 401;
  if (code === "WATCHLIST_EMPTY") return 400;
  if (code === "NEWS_PROVIDER_RATE_LIMITED") return 503;
  return 500;
}

export async function POST() {
  try {
    const result = await runManualNewsScan();
    return NextResponse.json(result, { status: result.ok ? 200 : 503 });
  } catch (error) {
    const code =
      error instanceof NewsServerError || error instanceof NewsProviderError
        ? error.code
        : "NEWS_SCAN_FAILED";
    return NextResponse.json({ ok: false, code }, { status: errorStatus(code) });
  }
}
