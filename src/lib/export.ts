import type { SavedRelease } from "./schemas";
export function filename(name: string): string {
  const clean = name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return `${clean || "untitled"}-release-kit`;
}
export function formatRelease(release: SavedRelease): string {
  const { kit, brief } = release;
  const selected = kit.titles.find(
    (title) => title.id === release.selectedTitleId,
  );
  return [
    brief.releaseName || "Untitled release",
    `Content type: ${brief.contentType}`,
    `Source: ${release.source === "demo" ? "Editable demo example" : "AI-generated, reviewed and edited by user"}`,
    "",
    "SELECTED TITLE",
    selected?.text || "No title selected",
    "",
    "TITLE OPTIONS",
    ...kit.titles.map((title) => `${title.approach}: ${title.text}`),
    "",
    "YOUTUBE DESCRIPTION",
    kit.description,
    "",
    "HASHTAGS",
    kit.hashtags.join(" "),
    "",
    "THUMBNAIL TEXT",
    ...kit.thumbnailTexts,
    "",
    "SOCIAL CAPTION",
    kit.socialCaption,
    "",
  ].join("\n");
}
export function downloadRelease(release: SavedRelease, format: "txt" | "json") {
  const blob = new Blob(
    [
      format === "json"
        ? JSON.stringify(release, null, 2)
        : formatRelease(release),
    ],
    {
      type:
        format === "json"
          ? "application/json;charset=utf-8"
          : "text/plain;charset=utf-8",
    },
  );
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${filename(release.brief.releaseName)}.${format}`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
