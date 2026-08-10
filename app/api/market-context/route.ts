import { NextResponse } from "next/server";
import { MarketContextProviderError } from "@/lib/market-context/finnhub";
import { getMarketContextSnapshot } from "@/lib/market-context/service";
import { createClient } from "@/lib/supabase/server";
import type { AppErrorCode } from "@/lib/app-errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(code: AppErrorCode, status: number) {
  return NextResponse.json({ ok: false, code }, { status });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return errorResponse("UNAUTHORIZED", 401);

    const refresh = new URL(request.url).searchParams.get("refresh") === "true";
    const snapshot = await getMarketContextSnapshot(refresh);
    return NextResponse.json({ ok: true, snapshot });
  } catch (error) {
    if (error instanceof MarketContextProviderError) {
      return errorResponse(error.code, error.code === "MARKET_CONTEXT_NOT_CONFIGURED" ? 503 : 502);
    }
    return errorResponse("MARKET_CONTEXT_FAILED", 500);
  }
}
