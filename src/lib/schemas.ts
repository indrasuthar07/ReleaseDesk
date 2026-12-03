import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).default("");
export const briefSchema = z.object({
  contentType: z.enum(["Song", "Short Film", "Music Video"]),
  concept: z
    .string()
    .trim()
    .min(10, "Describe your concept in at least 10 characters.")
    .max(2000),
  releaseName: optionalText(120),
  creator: optionalText(120),
  genre: optionalText(100),
  mood: optionalText(100),
  audience: optionalText(200),
  language: z.string().trim().min(1).max(80).default("English"),
  tone: z.string().trim().min(1).max(80).default("Cinematic"),
  context: optionalText(1500),
  credits: optionalText(1500),
  links: optionalText(2000).refine(
    (value) =>
      !value ||
      value.split(/\s+/).every((link) => {
        try {
          return ["https:", "http:"].includes(new URL(link).protocol);
        } catch {
          return false;
        }
      }),
    "Use complete http:// or https:// links, separated by spaces or new lines.",
  ),
});
export type ReleaseBrief = z.infer<typeof briefSchema>;
export const emptyBrief: ReleaseBrief = {
  contentType: "Song",
  concept: "",
  releaseName: "",
  creator: "",
  genre: "",
  mood: "",
  audience: "",
  language: "English",
  tone: "Cinematic",
  context: "",
  credits: "",
  links: "",
};

const titleSchema = z.object({
  text: z.string().trim().min(1).max(100),
  approach: z.string().trim().min(1).max(60),
});
const tagSchema = z
  .string()
  .regex(
    /^#[\p{L}\p{N}_]+$/u,
    "Use letters, numbers or underscores without spaces.",
  )
  .max(80);
const fields = {
  titles: z.array(titleSchema).length(5),
  description: z.string().trim().min(1).max(5000),
  hashtags: z.array(tagSchema).min(8).max(15),
  thumbnailTexts: z.array(z.string().trim().min(1).max(100)).length(3),
  socialCaption: z.string().trim().min(1).max(2200),
};
export const generatedKitSchema = z.object(fields).superRefine((kit, ctx) => {
  if (
    new Set(kit.hashtags.map((tag) => tag.toLowerCase())).size !==
    kit.hashtags.length
  )
    ctx.addIssue({
      code: "custom",
      path: ["hashtags"],
      message: "Hashtags must be unique.",
    });
  if (new Set(kit.titles.map((title) => title.text.toLowerCase())).size !== 5)
    ctx.addIssue({
      code: "custom",
      path: ["titles"],
      message: "Titles must be distinct.",
    });
});
// Editors may remove hashtags; live generation keeps stricter minimum counts.
export const kitSchema = z
  .object({
    ...fields,
    schemaVersion: z.literal(1),
    titles: z
      .array(titleSchema.extend({ id: z.string().min(1).max(100) }))
      .length(5),
    hashtags: z.array(tagSchema).max(15),
  })
  .refine(
    (kit) => new Set(kit.titles.map((title) => title.id)).size === 5,
    "Title IDs must be unique.",
  )
  .refine(
    (kit) =>
      new Set(kit.hashtags.map((tag) => tag.toLowerCase())).size ===
      kit.hashtags.length,
    "Hashtags must be unique.",
  );
export type ReleaseKit = z.infer<typeof kitSchema>;
export const sectionSchema = z.enum([
  "titles",
  "description",
  "hashtags",
  "thumbnailTexts",
  "socialCaption",
]);
export type Section = z.infer<typeof sectionSchema>;
export const regenerateSchema = z.object({
  brief: briefSchema,
  kit: kitSchema,
  section: sectionSchema,
  refinement: optionalText(500),
});
export const savedReleaseSchema = z
  .object({
    id: z.string().min(1).max(100),
    schemaVersion: z.literal(1),
    brief: briefSchema,
    kit: kitSchema,
    selectedTitleId: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    source: z.enum(["ai", "demo"]),
  })
  .refine(
    (release) =>
      release.selectedTitleId === null ||
      release.kit.titles.some((title) => title.id === release.selectedTitleId),
    "Selected title does not exist.",
  );
export type SavedRelease = z.infer<typeof savedReleaseSchema>;
export const historySchema = z.object({
  schemaVersion: z.literal(1),
  releases: z.array(savedReleaseSchema).max(50),
});

export function normalizeHashtags(tags: string[]): string[] {
  const seen = new Set<string>();
  return tags
    .map((tag) => `#${tag.trim().replace(/^#+/, "")}`)
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (tag === "#" || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
export function normalizeGenerated(value: unknown): unknown {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const candidate = value as Record<string, unknown>;
  return {
    ...candidate,
    ...(Array.isArray(candidate.hashtags) &&
    candidate.hashtags.every((tag) => typeof tag === "string")
      ? { hashtags: normalizeHashtags(candidate.hashtags as string[]) }
      : {}),
  };
}
export function makeKit(value: z.infer<typeof generatedKitSchema>): ReleaseKit {
  return {
    ...value,
    schemaVersion: 1,
    titles: value.titles.map((title) => ({
      ...title,
      id: crypto.randomUUID(),
    })),
  };
}
