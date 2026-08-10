import { StockDetailPage } from "@/components/stock-detail/stock-detail-page";

export default async function StockDetailRoute({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string | string[] }>;
}) {
  const params = await searchParams;
  const initialTicker = Array.isArray(params.ticker)
    ? params.ticker[0]
    : params.ticker;

  return <StockDetailPage initialTicker={initialTicker} />;
}
