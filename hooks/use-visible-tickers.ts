"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WATCHLIST_VISIBLE_TICKERS_DEBOUNCE_MS } from "@/lib/live-quotes/constants";

type TickerElement = HTMLElement | null;

function sameTickers(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((ticker, index) => ticker === right[index]);
}

export function useVisibleTickers(): {
  visibleTickers: string[];
  observeTicker: (ticker: string, surface: "desktop" | "mobile") => (element: TickerElement) => void;
} {
  const [visibleTickers, setVisibleTickers] = useState<string[]>([]);
  const observerRef = useRef<IntersectionObserver | undefined>(undefined);
  const nodesRef = useRef(new Map<string, HTMLElement>());
  const visibleNodesRef = useRef(new Set<HTMLElement>());
  const callbacksRef = useRef(new Map<string, (element: TickerElement) => void>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastPublishedKeyRef = useRef("");

  const publish = useCallback(() => {
    if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const tickers = [...new Set(
        [...visibleNodesRef.current]
          .map((node) => node.dataset.watchlistTicker)
          .filter((ticker): ticker is string => Boolean(ticker)),
      )].toSorted();
      const canonicalKey = tickers.join("|");
      if (canonicalKey === lastPublishedKeyRef.current) return;
      lastPublishedKeyRef.current = canonicalKey;
      setVisibleTickers((current) => sameTickers(current, tickers) ? current : tickers);
    }, WATCHLIST_VISIBLE_TICKERS_DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    const visibleNodes = visibleNodesRef.current;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const node = entry.target as HTMLElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.1) {
          visibleNodes.add(node);
        } else {
          visibleNodes.delete(node);
        }
      }
      publish();
    }, { threshold: 0.1, rootMargin: "200px 0px" });
    observerRef.current = observer;
    for (const node of nodesRef.current.values()) observer.observe(node);

    return () => {
      observer.disconnect();
      observerRef.current = undefined;
      visibleNodes.clear();
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    };
  }, [publish]);

  const observeTicker = useCallback((ticker: string, surface: "desktop" | "mobile") => {
    const key = `${surface}:${ticker}`;
    const existing = callbacksRef.current.get(key);
    if (existing) return existing;
    const callback = (element: TickerElement) => {
      const previous = nodesRef.current.get(key);
      if (previous) {
        observerRef.current?.unobserve(previous);
        visibleNodesRef.current.delete(previous);
        nodesRef.current.delete(key);
      }
      if (element) {
        nodesRef.current.set(key, element);
        observerRef.current?.observe(element);
      }
      publish();
    };
    callbacksRef.current.set(key, callback);
    return callback;
  }, [publish]);

  return { visibleTickers, observeTicker };
}
