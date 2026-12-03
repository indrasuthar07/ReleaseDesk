import "server-only";
import { ThinkingLevel } from "@google/genai";
import { z } from "zod";
import {
  generatedKitSchema,
  makeKit,
  normalizeGenerated,
  type ReleaseBrief,
  type ReleaseKit,
  type Section,
} from "@/lib/schemas";
import { getClient } from "./client";
import { AppError, providerError } from "./errors";
import { buildPrompt, systemPrompt } from "./prompts";

export async function generateKit(
  brief: ReleaseBrief,
  regeneration?: { section: Section; kit: ReleaseKit; refinement: string },
): Promise<ReleaseKit> {
  const { client, model } = getClient();
  const prompt = buildPrompt(brief, regeneration);
  // Two total calls: one repair for invalid output OR one retry for a transient failure.
  for (let attempt = 0; attempt < 2; attempt++) {
    let text: string | undefined;
    try {
      const response = await client.models.generateContent({
        model,
        contents:
          prompt +
          (attempt
            ? "\nEnsure all output meets the schema and content rules exactly."
            : ""),
        config: {
          systemInstruction: systemPrompt,
          responseMimeType: "application/json",
          maxOutputTokens: 65536,
          ...(model.startsWith("gemini-4") || model.startsWith("gemini-3")
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
          responseJsonSchema: z.toJSONSchema(generatedKitSchema),
          httpOptions: { timeout: 25000, retryOptions: { attempts: 1 } },
        },
      });
      text = response.text;
    } catch (error) {
      const status = (error as { status?: number })?.status;
      if (attempt === 0 && status && [500, 502, 503].includes(status)) continue;
      throw providerError(error);
    }
    try {
      return makeKit(
        generatedKitSchema.parse(normalizeGenerated(JSON.parse(text ?? ""))),
      );
    } catch {
      if (attempt === 1)
        throw new AppError(
          "INVALID_AI_RESPONSE",
          "The returned content could not be validated. Please try again with a more specific brief.",
          502,
        );
    }
  }
  throw new AppError(
    "INVALID_AI_RESPONSE",
    "The returned content could not be validated.",
    502,
  );
}
