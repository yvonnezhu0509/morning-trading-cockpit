import { createHash } from "node:crypto";
import type { PremarketAiContext } from "@/types/premarket-ai";

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right, "en-US"))
        .map(([key, child]) => [key, stableValue(child)]),
    );
  }
  return value;
}

export function createPremarketAiInputHash(input: {
  context: PremarketAiContext;
  model: string;
  promptVersion: string;
}): string {
  return createHash("sha256")
    .update(JSON.stringify(stableValue({ ...input.context, model: input.model, promptVersion: input.promptVersion })), "utf8")
    .digest("hex");
}
