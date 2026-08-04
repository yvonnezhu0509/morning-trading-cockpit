import "server-only";

import { createHash } from "node:crypto";

export function createNewsContentHash(input: {
  provider: string;
  externalId: string;
  url: string;
  title: string;
  publishedAt: string;
}): string {
  const stableValue = [
    input.provider.trim().toLowerCase(),
    input.externalId.trim(),
    input.url.trim().toLowerCase(),
    input.title.trim().replace(/\s+/g, " ").toLowerCase(),
    input.publishedAt,
  ].join("\n");

  return createHash("sha256").update(stableValue).digest("hex");
}
