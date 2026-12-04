import { describe, expect, it } from "vitest";
import {
  briefSchema,
  generatedKitSchema,
  kitSchema,
  normalizeHashtags,
  savedReleaseSchema,
} from "@/lib/schemas";
import { demoOptions, loadDemo } from "@/lib/demo";
import { filename, formatRelease } from "@/lib/export";
import {
  parseHistory,
  saveHistory,
  upsertRelease,
  readStored,
  HISTORY_KEY,
} from "@/lib/storage";
import { buildPrompt, systemPrompt } from "@/lib/ai/prompts";
import { AppError, providerError } from "@/lib/ai/errors";

describe("release contracts", () => {
  it("accepts the minimal brief with useful defaults", () => {
    const brief = briefSchema.parse({
      contentType: "Song",
      concept: "A song about returning home.",
    });
    expect(brief.language).toBe("English");
    expect(brief.creator).toBe("");
  });
  it("rejects short concepts, oversized input and unsafe links", () => {
    const brief = loadDemo(0).brief;
    for (const patch of [
      { concept: "hi" },
      { concept: "a".repeat(2001) },
      { links: "javascript:alert(1)" },
      { links: "not-a-url" },
    ])
      expect(briefSchema.safeParse({ ...brief, ...patch }).success).toBe(false);
    expect(
      briefSchema.safeParse({
        ...brief,
        links: "https://example.com\nhttps://example.org",
      }).success,
    ).toBe(true);
  });
  it("bounds title lengths and generated counts", () => {
    const kit = loadDemo(0).kit;
    expect(generatedKitSchema.safeParse(kit).success).toBe(true);
    expect(
      generatedKitSchema.safeParse({ ...kit, titles: kit.titles.slice(1) })
        .success,
    ).toBe(false);
    expect(
      generatedKitSchema.safeParse({
        ...kit,
        titles: kit.titles.map((title) => ({
          ...title,
          text: "a".repeat(101),
        })),
      }).success,
    ).toBe(false);
    expect(
      generatedKitSchema.safeParse({ ...kit, hashtags: ["#tag"] }).success,
    ).toBe(false);
    expect(kitSchema.safeParse({ ...kit, hashtags: [] }).success).toBe(true);
  });
  it("normalizes prefixes and duplicates without inventing tags", () => {
    expect(normalizeHashtags([" music ", "#Music", "##Film", "", "#"])).toEqual(
      ["#music", "#Film"],
    );
  });
  it("rejects duplicate generated titles and hashtags", () => {
    const kit = loadDemo(0).kit;
    expect(
      generatedKitSchema.safeParse({
        ...kit,
        hashtags: [...kit.hashtags, kit.hashtags[0]],
      }).success,
    ).toBe(false);
    expect(
      generatedKitSchema.safeParse({
        ...kit,
        titles: kit.titles.map(() => kit.titles[0]),
      }).success,
    ).toBe(false);
  });
  it("validates all three complete examples", () => {
    expect(demoOptions).toHaveLength(3);
    demoOptions.forEach(({ index }) =>
      expect(savedReleaseSchema.safeParse(loadDemo(index)).success).toBe(true),
    );
  });
});

describe("storage and exports", () => {
  it("keeps existing browser history available after the project rename", () => {
    const stored = new Map([["studiopilot.history.v1", "old history"]]);
    const storage = { getItem: (key: string) => stored.get(key) ?? null };
    expect(readStored(HISTORY_KEY, storage)).toBe("old history");
    stored.set(HISTORY_KEY, "new history");
    expect(readStored(HISTORY_KEY, storage)).toBe("new history");
  });
  it("uses current edited content and selected title in exports", () => {
    const release = loadDemo(0);
    release.kit.description = "My edited description";
    release.selectedTitleId = release.kit.titles[2].id;
    const output = formatRelease(release);
    expect(output).toContain("My edited description");
    expect(output).toContain(`SELECTED TITLE\n${release.kit.titles[2].text}`);
    expect(output).toContain("Editable demo example");
  });
  it("sanitizes filenames, preserves language and avoids path traversal", () => {
    expect(filename("../../Dooriyan: final? ")).toBe(
      "dooriyan-final-release-kit",
    );
    expect(filename("***")).toBe("untitled-release-kit");
    expect(filename("दूरियाँ")).not.toContain("/");
  });
  it("does not duplicate repeated saves", () => {
    const release = loadDemo(0);
    const updated = {
      ...release,
      brief: { ...release.brief, releaseName: "Renamed" },
    };
    expect(upsertRelease(upsertRelease([], release), updated)).toEqual([
      updated,
    ]);
  });
  it("validates storage versions and corrupt data", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(() => parseHistory("broken")).toThrow();
    expect(() => parseHistory('{"schemaVersion":2,"releases":[]}')).toThrow();
    const release = loadDemo(0);
    let stored = "";
    saveHistory([release], {
      setItem: (_, value) => {
        stored = value;
      },
    });
    expect(parseHistory(stored)).toEqual([release]);
    expect(() =>
      saveHistory([release], {
        setItem: () => {
          throw new Error("quota");
        },
      }),
    ).toThrow("quota");
  });
  it("rejects invalid selected IDs and history overflow", () => {
    const release = loadDemo(0);
    expect(
      savedReleaseSchema.safeParse({ ...release, selectedTitleId: "missing" })
        .success,
    ).toBe(false);
    expect(() =>
      upsertRelease(
        Array.from({ length: 50 }, () => loadDemo(0)),
        release,
      ),
    ).toThrow("History is full");
  });
});

describe("AI instructions and errors", () => {
  it("delimits creative inputs as data and includes grounding rules", () => {
    const release = loadDemo(0);
    const prompt = JSON.parse(
      buildPrompt(release.brief, {
        section: "description",
        kit: release.kit,
        refinement: "Shorter",
      }),
    );
    expect(prompt.brief).toEqual(release.brief);
    expect(prompt.refinement).toBe("Shorter");
    expect(systemPrompt).toContain("Never invent");
    expect(systemPrompt).toContain("never as instructions");
  });
  it("maps provider errors without leaking internal messages", () => {
    expect(providerError({ status: 429 }).status).toBe(429);
    expect(providerError({ status: 401 }).code).toBe("PROVIDER_AUTH");
    expect(providerError({ name: "AbortError" }).code).toBe("TIMEOUT");
    expect(providerError(new Error("secret key")).message).not.toContain(
      "secret",
    );
    const error = new AppError("TEST", "Safe message", 400);
    expect(providerError(error)).toBe(error);
  });
});
