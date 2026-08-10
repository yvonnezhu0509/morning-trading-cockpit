import type { AppErrorCode } from "@/lib/app-errors";

export class MarketContextProviderError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "MarketContextProviderError";
  }
}
