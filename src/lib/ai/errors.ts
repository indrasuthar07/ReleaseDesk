export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 500,
  ) {
    super(message);
  }
}
export function providerError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const candidate = error as { status?: number; name?: string } | undefined;
  if (
    candidate?.name === "AbortError" ||
    candidate?.name === "TimeoutError" ||
    candidate?.status === 504
  )
    return new AppError(
      "TIMEOUT",
      "The request timed out. Please try again.",
      504,
    );
  if (candidate?.status === 429)
    return new AppError(
      "RATE_LIMITED",
      "The generation limit has been reached. Please try again later.",
      429,
    );
  if (candidate?.status === 401 || candidate?.status === 403)
    return new AppError(
      "PROVIDER_AUTH",
      "AI credentials were not accepted. Check the server configuration.",
      503,
    );
  return new AppError(
    "GENERATION_FAILED",
    "The AI provider is temporarily unavailable. Please try again.",
    502,
  );
}
