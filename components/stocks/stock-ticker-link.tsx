import Link from "next/link";
import {
  canonicalizeStockTicker,
  getStockDetailHref,
} from "@/lib/stock-detail/navigation";

export function StockTickerLink({
  ticker,
  className = "",
}: {
  ticker: string;
  className?: string;
}) {
  const canonicalTicker = canonicalizeStockTicker(ticker);

  return (
    <Link
      href={getStockDetailHref(canonicalTicker)}
      prefetch={false}
      className={`inline-flex max-w-full font-medium text-slate-900 decoration-teal-600 decoration-1 underline-offset-4 transition-colors hover:text-teal-800 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 ${className}`}
    >
      {canonicalTicker}
    </Link>
  );
}
