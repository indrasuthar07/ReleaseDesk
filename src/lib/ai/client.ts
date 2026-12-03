import "server-only";
import { GoogleGenAI } from "@google/genai";
import { AppError } from "./errors";
export function getClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  if (!apiKey || !model)
    throw new AppError(
      "NOT_CONFIGURED",
      "Live AI generation is not configured. Explore an example, or configure the server's Gemini key and model.",
      503,
    );
  return {
    client: new GoogleGenAI({ apiKey, httpOptions: { timeout: 25000 } }),
    model,
  };
}
