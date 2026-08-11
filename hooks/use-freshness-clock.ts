"use client";

import { useEffect, useState } from "react";

export function useFreshnessClock(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      if (interval !== undefined) clearInterval(interval);
      interval = undefined;
    };
    const start = () => {
      stop();
      setNow(Date.now());
      if (document.visibilityState === "visible") {
        interval = setInterval(() => setNow(Date.now()), 5_000);
      }
    };
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      stop();
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return now;
}
