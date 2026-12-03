import { beforeEach, describe, expect, it, vi } from "vitest";
const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@google/genai", () => ({
  ThinkingLevel: { LOW: "LOW" },
  GoogleGenAI: class {
    models = { generateContent: generate };
  },
}));
import { POST as generateRoute } from "@/app/api/generate/route";
import { POST as regenerateRoute } from "@/app/api/regenerate/route";
import { GET as healthRoute } from "@/app/api/health/route";
import { loadDemo } from "@/lib/demo";

function request(body: unknown, raw = false) {
  return new Request("http://localhost/api/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": crypto.randomUUID(),
    },
    body: raw ? String(body) : JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubEnv("GEMINI_MODEL", "test-model");
  generate.mockReset();
  generate.mockResolvedValue({ text: JSON.stringify(loadDemo(0).kit) });
});

describe("route and provider integration", () => {
  it("returns a validated kit with app-generated IDs", async () => {
    vi.stubEnv("GEMINI_MODEL", "gemini-4-hydrogen");
    const response = await generateRoute(request(loadDemo(0).brief));
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.data.titles).toHaveLength(5);
    expect(result.data.schemaVersion).toBe(1);
    expect(generate.mock.calls[0][0].config.responseMimeType).toBe(
      "application/json",
    );
    expect(generate.mock.calls[0][0].config.thinkingConfig).toEqual({
      thinkingLevel: "LOW",
    });
    expect(generate.mock.calls[0][0].config.maxOutputTokens).toBe(65536);
  });
  it("rejects invalid briefs and malformed JSON without calling AI", async () => {
    expect((await generateRoute(request({ concept: "hi" }))).status).toBe(400);
    expect((await generateRoute(request("{bad", true))).status).toBe(400);
    expect(generate).not.toHaveBeenCalled();
  });
  it("bounds body size even without a content-length header", async () => {
    expect(
      (await generateRoute(request({ data: "a".repeat(41000) }))).status,
    ).toBe(413);
    expect(generate).not.toHaveBeenCalled();
  });
  it("reports missing credentials without silently returning demo data", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await generateRoute(request(loadDemo(0).brief));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("NOT_CONFIGURED");
    expect(generate).not.toHaveBeenCalled();
  });
  it("repairs malformed output once and rejects a second failure", async () => {
    generate.mockResolvedValue({ text: "not-json" });
    const response = await generateRoute(request(loadDemo(0).brief));
    expect(response.status).toBe(502);
    expect(generate).toHaveBeenCalledTimes(2);
    expect((await response.json()).error.code).toBe("INVALID_AI_RESPONSE");
  });
  it("accepts a valid repair", async () => {
    generate.mockResolvedValueOnce({ text: "{}" });
    expect((await generateRoute(request(loadDemo(0).brief))).status).toBe(200);
    expect(generate).toHaveBeenCalledTimes(2);
  });
  it.each([
    { status: 429, expected: 429 },
    { name: "AbortError", expected: 504 },
    { status: 403, expected: 503 },
  ])("does not retry quota/auth/timeout failures: %o", async (failure) => {
    generate.mockRejectedValue(failure);
    expect((await generateRoute(request(loadDemo(0).brief))).status).toBe(
      failure.expected,
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("retries a transient failure only once", async () => {
    generate.mockRejectedValue({ status: 503 });
    expect((await generateRoute(request(loadDemo(0).brief))).status).toBe(502);
    expect(generate).toHaveBeenCalledTimes(2);
  });
  it("regenerates only the requested section", async () => {
    const release = loadDemo(0);
    const before = structuredClone(release.kit);
    generate.mockResolvedValue({
      text: JSON.stringify({
        ...release.kit,
        description: "A shorter description.",
      }),
    });
    const response = await regenerateRoute(
      request({
        brief: release.brief,
        kit: release.kit,
        section: "description",
        refinement: "Shorter",
      }),
    );
    expect(await response.json()).toEqual({
      success: true,
      data: { section: "description", value: "A shorter description." },
    });
    expect(release.kit).toEqual(before);
  });
  it("limits bursts without calling the provider for rejected requests", async () => {
    const ip = crypto.randomUUID();
    const call = () => {
      const req = request(loadDemo(0).brief);
      req.headers.set("x-forwarded-for", ip);
      return generateRoute(req);
    };
    for (let i = 0; i < 8; i++) expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(429);
    expect(generate).toHaveBeenCalledTimes(8);
  });
  it("health reports only safe configuration flags without an AI call", async () => {
    expect(await (await healthRoute()).json()).toEqual({
      success: true,
      data: { status: "ok", liveConfigured: true, demoEnabled: true },
    });
    expect(generate).not.toHaveBeenCalled();
  });
});
