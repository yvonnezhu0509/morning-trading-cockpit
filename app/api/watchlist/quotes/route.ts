import { NextResponse } from "next/server";
import {
  getWatchlistQuotes,
  WatchlistQuoteServiceError,
} from "@/lib/watchlist/quote-service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(code: string, status: number) {
  return NextResponse.json({ ok: false, code }, { status });
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return errorResponse("UNAUTHORIZED", 401);

    const body: unknown = await request.json().catch(() => null);
    const tickers = body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>).tickers
      : undefined;
    const result = await getWatchlistQuotes(tickers);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof WatchlistQuoteServiceError) {
      const status = error.code === "INVALID_WATCHLIST_QUOTE_REQUEST"
        ? 400
        : error.code === "LIVE_QUOTE_NOT_CONFIGURED"
          ? 503
          : 502;
      return errorResponse(error.code, status);
    }
    return errorResponse("WATCHLIST_QUOTES_FAILED", 500);
  }
}
