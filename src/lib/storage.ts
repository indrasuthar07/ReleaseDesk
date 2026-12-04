import {
  historySchema,
  savedReleaseSchema,
  type SavedRelease,
} from "./schemas";
export const HISTORY_KEY = "releasedesk.history.v1";
export const DRAFT_KEY = "releasedesk.draft.v1";
// Read the previous namespace so existing browser data survives the rename.
export function readStored(
  key: typeof HISTORY_KEY | typeof DRAFT_KEY,
  storage: Pick<Storage, "getItem"> = localStorage,
): string | null {
  return (
    storage.getItem(key) ??
    storage.getItem(key.replace("releasedesk.", "studiopilot."))
  );
}
export function parseHistory(raw: string | null): SavedRelease[] {
  if (!raw) return [];
  return historySchema.parse(JSON.parse(raw)).releases;
}
export function saveHistory(
  releases: SavedRelease[],
  storage: Pick<Storage, "setItem"> = localStorage,
) {
  const validated = historySchema.parse({ schemaVersion: 1, releases });
  storage.setItem(HISTORY_KEY, JSON.stringify(validated));
}
export function upsertRelease(
  history: SavedRelease[],
  release: SavedRelease,
): SavedRelease[] {
  const validated = savedReleaseSchema.parse(release);
  const result = [
    validated,
    ...history.filter((item) => item.id !== validated.id),
  ];
  if (result.length > 50)
    throw new Error(
      "History is full. Export and delete an older release before saving another.",
    );
  return result;
}
