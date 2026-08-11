import { NextResponse } from "next/server";
import {
  getStockDetailQuote,
  StockQuoteServiceError,
} from "@/lib/stock-detail/quote-service";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(code: string, status: number) {
  return NextResponse.json({ ok: false, code }, { status });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return errorResponse("UNAUTHORIZED", 401);

    const url = new URL(request.url);
    const ticker = url.searchParams.get("ticker") ?? "";
    const force = url.searchParams.get("refresh") === "true";
    const quote = await getStockDetailQuote(ticker, force);
    return NextResponse.json({ ok: true, quote });
  } catch (error) {
    if (error instanceof StockQuoteServiceError) {
      const status = error.code === "INVALID_TICKER"
        ? 400
        : error.code === "LIVE_QUOTE_NOT_CONFIGURED"
          ? 503
          : 502;
      return errorResponse(error.code, status);
    }
    return errorResponse("LIVE_QUOTE_FAILED", 500);
  }
}
