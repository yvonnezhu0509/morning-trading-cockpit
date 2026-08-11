import { StockDetailPage } from "@/components/stock-detail/stock-detail-page";
import { canonicalizeStockTicker } from "@/lib/stock-detail/navigation";

export default async function StockDetailRoute({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string | string[] }>;
}) {
  const params = await searchParams;
  const tickerParam = Array.isArray(params.ticker)
    ? params.ticker[0]
    : params.ticker;
  const initialTicker = tickerParam
    ? canonicalizeStockTicker(tickerParam)
    : undefined;

  return (
    <StockDetailPage
      key={initialTicker ?? "default-watchlist-stock"}
      initialTicker={initialTicker}
    />
  );
}
