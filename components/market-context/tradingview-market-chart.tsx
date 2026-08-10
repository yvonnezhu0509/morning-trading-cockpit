"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { Locale } from "@/i18n/config";
import {
  createTradingViewChartOptions,
  TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL,
  TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS,
  type TradingViewChartMode,
} from "@/lib/market-context/tradingview";

type WidgetState = "loading" | "ready" | "error";

export function TradingViewMarketChart({
  symbol,
  mode,
  locale,
  label,
  loadingLabel,
  errorLabel,
  heightClassName = "h-[360px] sm:h-[460px]",
}: {
  symbol: string;
  mode: TradingViewChartMode;
  locale: Locale;
  label: string;
  loadingLabel: string;
  errorLabel: string;
  heightClassName?: string;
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
      createTradingViewChartOptions({ symbol, mode, locale }),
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
      className={`relative min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white ${heightClassName}`}
    >
      <div ref={containerRef} className="tradingview-widget-container size-full" />
      {widgetState === "loading" ? (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-slate-50 p-6">
          <div aria-hidden="true" className="absolute inset-5 animate-pulse sm:inset-8">
            <div className="h-full rounded-lg border border-slate-200 bg-white" />
            <div className="absolute inset-x-5 top-1/4 h-px bg-slate-100" />
            <div className="absolute inset-x-5 top-1/2 h-px bg-slate-100" />
            <div className="absolute inset-x-5 top-3/4 h-px bg-slate-100" />
            <div className="absolute inset-y-5 left-1/3 w-px bg-slate-100" />
            <div className="absolute inset-y-5 left-2/3 w-px bg-slate-100" />
          </div>
          <span className="relative flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">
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
