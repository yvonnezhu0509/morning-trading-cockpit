import "server-only";

import { getPremarketAiModel, PREMARKET_AI_PROMPT_VERSION } from "@/lib/premarket-ai/constants";
import { hasSufficientPremarketAiContext } from "@/lib/premarket-ai/context";
import { loadPremarketAiContext } from "@/lib/premarket-ai/context-supabase";
import { PremarketAiError } from "@/lib/premarket-ai/errors";
import { createPremarketAiInputHash } from "@/lib/premarket-ai/input-hash";
import { generatePremarketAiDraft } from "@/lib/premarket-ai/openai-draft";
import type { PremarketAiDraftRequest } from "@/lib/premarket-ai/request";
import type { PremarketAiDraftResponse } from "@/types/premarket-ai";

export async function createPremarketAiDraft(
  input: PremarketAiDraftRequest,
): Promise<PremarketAiDraftResponse> {
  const context = await loadPremarketAiContext({ planDate: input.planDate, locale: input.locale });
  if (!hasSufficientPremarketAiContext(context)) {
    // This branch occurs before OpenAI client creation, so an empty watchlist alone never incurs usage.
    throw new PremarketAiError("PREMARKET_AI_INSUFFICIENT_CONTEXT");
  }
  const model = getPremarketAiModel();
  const inputHash = createPremarketAiInputHash({
    context,
    model,
    promptVersion: PREMARKET_AI_PROMPT_VERSION,
  });

  // No persistent draft store exists in v1. Both force values intentionally generate a new draft;
  // force is retained only for a future cache-compatible API contract.
  void input.force;
  const generated = await generatePremarketAiDraft({ context, model });
  return {
    ok: true,
    draft: generated.draft,
    metadata: {
      planDate: input.planDate,
      locale: input.locale,
      model,
      promptVersion: PREMARKET_AI_PROMPT_VERSION,
      inputHash,
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      newsItemsUsed: context.newsAnalyses.length,
      researchItemsUsed: context.researchItems.length,
      watchlistItemsConsidered: context.watchlist.length,
      marketContextAssetsAvailable: context.marketContext.availableAssets.length,
      marketContextAssetsUnavailable: context.marketContext.unavailableAssets.length,
    },
  };
}
