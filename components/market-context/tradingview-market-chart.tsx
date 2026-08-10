"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { Locale } from "@/i18n/config";
import {
  createTradingViewMarketChartOptions,
  TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL,
  TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS,
  type MarketContextChartMode,
} from "@/lib/market-context/tradingview";

type WidgetState = "loading" | "ready" | "error";

export function TradingViewMarketChart({
  symbol,
  mode,
  locale,
  label,
  loadingLabel,
  errorLabel,
}: {
  symbol: string;
  mode: MarketContextChartMode;
  locale: Locale;
  label: string;
  loadingLabel: string;
  errorLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [widgetState, setWidgetState] = useState<WidgetState>("loading");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let active = true;
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    widget.style.height = "100%";
    widget.style.width = "100%";

    const script = document.createElement("script");
    script.src = TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL;
    script.type = "text/javascript";
    script.async = true;
    script.textContent = JSON.stringify(
      createTradingViewMarketChartOptions({ symbol, mode, locale }),
    );

    const observer = new MutationObserver(() => {
      if (active && container.querySelector("iframe")) {
        setWidgetState("ready");
        observer.disconnect();
      }
    });
    const timeout = window.setTimeout(() => {
      if (active && !container.querySelector("iframe")) {
        setWidgetState("error");
        observer.disconnect();
        container.replaceChildren();
      }
    }, TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS);
    script.addEventListener("error", () => {
      if (!active) return;
      setWidgetState("error");
      observer.disconnect();
      window.clearTimeout(timeout);
      container.replaceChildren();
    });

    observer.observe(container, { childList: true, subtree: true });
    container.replaceChildren(widget, script);

    return () => {
      active = false;
      observer.disconnect();
      window.clearTimeout(timeout);
      container.replaceChildren();
    };
  }, [locale, mode, symbol]);

  return (
    <div
      aria-busy={widgetState === "loading"}
      aria-label={label}
      className="relative h-[360px] min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white sm:h-[460px]"
    >
      <div ref={containerRef} className="tradingview-widget-container size-full" />
      {widgetState === "loading" ? (
        <div role="status" className="absolute inset-0 flex items-center justify-center bg-slate-50">
          <span className="flex items-center gap-2 text-sm text-slate-500">
            <LoaderCircle className="size-4 animate-spin text-teal-700" aria-hidden="true" />
            {loadingLabel}
          </span>
        </div>
      ) : widgetState === "error" ? (
        <div role="alert" className="absolute inset-0 flex items-center justify-center bg-slate-50 p-6 text-center text-sm text-slate-600">
          {errorLabel}
        </div>
      ) : null}
    </div>
  );
}
