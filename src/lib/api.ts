import "server-only";
import { z } from "zod";
import { AppError, providerError } from "./ai/errors";

const buckets = new Map<string, { count: number; reset: number }>();
// Best effort, per-process protection only. Deploy with a durable gateway limiter for public use.
export function rateLimit(request: Request) {
  const now = Date.now();
  for (const [key, entry] of buckets)
    if (entry.reset <= now) buckets.delete(key);
  const key =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const bucket = buckets.get(key) || { count: 0, reset: now + 60_000 };
  if (bucket.count >= 8 || (!buckets.has(key) && buckets.size >= 1000))
    throw new AppError(
      "RATE_LIMITED",
      "Too many requests. Please wait a minute before trying again.",
      429,
    );
  bucket.count++;
  buckets.set(key, bucket);
}
export async function readBody(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new AppError("INVALID_REQUEST", "Send the request as JSON.", 415);
  if (Number(request.headers.get("content-length")) > 40_000)
    throw new AppError("TOO_LARGE", "The request is too large.", 413);
  const reader = request.body?.getReader();
  if (!reader)
    throw new AppError("INVALID_JSON", "The request body is missing.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 40_000) {
        await reader.cancel();
        throw new AppError("TOO_LARGE", "The request is too large.", 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    try {
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      throw new AppError(
        "INVALID_JSON",
        "The request contains invalid JSON.",
        400,
      );
    }
  } finally {
    reader.releaseLock();
  }
}
export function failure(error: unknown) {
  const mapped =
    error instanceof z.ZodError
      ? new AppError(
          "INVALID_INPUT",
          error.issues[0]?.message || "Check the release brief.",
          400,
        )
      : providerError(error);
  return Response.json(
    { success: false, error: { code: mapped.code, message: mapped.message } },
    { status: mapped.status, headers: { "Cache-Control": "no-store" } },
  );
}
