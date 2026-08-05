import "server-only";

import OpenAI from "openai";
import { AiNewsAnalysisError } from "@/lib/ai-news-analysis/errors";

export function createOpenAIClient(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new AiNewsAnalysisError("OPENAI_NOT_CONFIGURED");

  return new OpenAI({
    apiKey,
    timeout: 45_000,
    maxRetries: 1,
  });
}
