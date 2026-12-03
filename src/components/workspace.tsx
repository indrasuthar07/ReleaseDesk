"use client";

import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  AudioLines,
  Plus,
  Save,
  Copy,
  Download,
  FolderOpen,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeft,
  FileText,
  LoaderCircle,
} from "lucide-react";
import { BriefForm } from "./brief-form";
import { KitEditor, sectionLabels } from "./kit-editor";
import {
  briefSchema,
  emptyBrief,
  kitSchema,
  savedReleaseSchema,
  type ReleaseBrief,
  type ReleaseKit,
  type SavedRelease,
  type Section,
} from "@/lib/schemas";
import { demoOptions, loadDemo } from "@/lib/demo";
import {
  DRAFT_KEY,
  HISTORY_KEY,
  parseHistory,
  saveHistory,
  upsertRelease,
} from "@/lib/storage";
import { downloadRelease, formatRelease } from "@/lib/export";

type Props = { demoEnabled: boolean; liveConfigured: boolean };
async function request(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(
      "The server returned an unreadable response. Please try again.",
    );
  }
  if (!response.ok || !result.success)
    throw new Error(
      result.error?.message || "The request failed. Please try again.",
    );
  return result.data;
}
function message(error: unknown) {
  return error instanceof Error
    ? error.name === "TimeoutError"
      ? "The request timed out. Please try again."
      : error.message
    : "Something went wrong. Please try again.";
}

export function Workspace({ demoEnabled, liveConfigured }: Props) {
  const [brief, setBrief] = useState<ReleaseBrief>({ ...emptyBrief });
  const [release, setRelease] = useState<SavedRelease | null>(null);
  const [history, setHistory] = useState<SavedRelease[]>([]);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [sidebar, setSidebar] = useState(false);
  const [pending, setPending] = useState<Partial<Record<Section, boolean>>>({});
  const [sectionErrors, setSectionErrors] = useState<
    Partial<Record<Section, string>>
  >({});
  const [previous, setPrevious] = useState<
    Partial<
      Record<Section, { kit: ReleaseKit; selectedTitleId: string | null }>
    >
  >({});
  const [dirty, setDirty] = useState(false);
  const activeId = useRef<string | null>(null);
  const workspaceVersion = useRef(0);
  const requestLocks = useRef(new Set<Section>());
  const generationLock = useRef(false);
  const historyDamaged = useRef(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      try {
        setHistory(parseHistory(localStorage.getItem(HISTORY_KEY)));
      } catch {
        historyDamaged.current = true;
        setStorageError(
          "Saved history could not be read. Existing data has been kept. Export your current release before replacing it.",
        );
      }
      try {
        const raw = localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const draft = JSON.parse(raw);
          const parsed = briefSchema
            .extend({ concept: z.string().max(2000) })
            .safeParse(draft.brief);
          // An unfinished concept is valid draft text even before it passes generation validation.
          if (parsed.success) setBrief(parsed.data);
          const saved = savedReleaseSchema.safeParse(draft.release);
          if (saved.success) {
            setRelease(saved.data);
            activeId.current = saved.data.id;
            setDirty(true);
          }
        }
      } catch {
        setStorageError(
          (current) =>
            current ||
            "The previous draft could not be restored. Your saved history is separate.",
        );
      }
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ brief, release }));
      } catch {
        setStorageError(
          "Browser storage is unavailable or full. Export your work to keep a copy.",
        );
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [brief, release, ready]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function open(next: SavedRelease | null) {
    if (busy) return;
    if (
      dirty &&
      !window.confirm(
        "Leave this unsaved release? Save or export it first if you want to keep these changes.",
      )
    )
      return;
    activeId.current = next?.id ?? null;
    workspaceVersion.current++;
    setRelease(next);
    setBrief(next ? { ...next.brief } : { ...emptyBrief });
    setPrevious({});
    setPending({});
    requestLocks.current.clear();
    setSectionErrors({});
    setError("");
    setDirty(false);
    setSidebar(false);
  }
  async function generate() {
    if (generationLock.current) return;
    if (requestLocks.current.size) {
      setError(
        "Wait for section regeneration to finish before generating a new kit.",
      );
      return;
    }
    const parsed = briefSchema.safeParse(brief);
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    if (
      dirty &&
      !window.confirm(
        "Generate a new kit and replace the current unsaved content?",
      )
    )
      return;
    generationLock.current = true;
    setBusy(true);
    setError("");
    try {
      const kit = kitSchema.parse(await request("/api/generate", parsed.data));
      const now = new Date().toISOString();
      const next: SavedRelease = {
        id: crypto.randomUUID(),
        schemaVersion: 1,
        brief: parsed.data,
        kit,
        selectedTitleId: kit.titles[0].id,
        createdAt: now,
        updatedAt: now,
        source: "ai",
      };
      activeId.current = next.id;
      setRelease(next);
      setPrevious({});
      setSectionErrors({});
      setDirty(true);
      setNotice("Release kit prepared. Review and edit before publishing.");
    } catch (failure) {
      setError(message(failure));
    } finally {
      generationLock.current = false;
      setBusy(false);
    }
  }
  function changeKit(kit: ReleaseKit) {
    setRelease((current) =>
      current
        ? { ...current, kit, updatedAt: new Date().toISOString() }
        : current,
    );
    setDirty(true);
  }
  async function regenerate(section: Section, refinement: string) {
    if (!release || busy || requestLocks.current.has(section)) return;
    if (release.source === "demo") {
      setSectionErrors((current) => ({
        ...current,
        [section]:
          "This is a prepared demo example. Generate a live kit with a configured Gemini key to use AI regeneration. You can edit all sample content directly.",
      }));
      return;
    }
    const id = release.id;
    const version = workspaceVersion.current;
    const selectedTitleId = release.selectedTitleId;
    const before = release.kit;
    requestLocks.current.add(section);
    setPending((current) => ({ ...current, [section]: true }));
    setSectionErrors((current) => ({ ...current, [section]: "" }));
    try {
      const result = (await request("/api/regenerate", {
        brief: release.brief,
        kit: release.kit,
        section,
        refinement,
      })) as { section: Section; value: unknown };
      if (activeId.current !== id || workspaceVersion.current !== version)
        return;
      if (result.section !== section)
        throw new Error("The response did not match the requested section.");
      const validated = kitSchema.parse({ ...before, [section]: result.value });
      setPrevious((current) => ({
        ...current,
        [section]: { kit: before, selectedTitleId },
      }));
      setRelease((current) =>
        current?.id === id
          ? {
              ...current,
              kit: { ...current.kit, [section]: validated[section] },
              selectedTitleId:
                section === "titles"
                  ? validated.titles[0].id
                  : current.selectedTitleId,
              updatedAt: new Date().toISOString(),
            }
          : current,
      );
      setDirty(true);
      setNotice(
        `${sectionLabels[section]} regenerated. Undo is available beside the section heading.`,
      );
    } catch (failure) {
      if (activeId.current === id && workspaceVersion.current === version)
        setSectionErrors((current) => ({
          ...current,
          [section]: message(failure),
        }));
    } finally {
      if (activeId.current === id && workspaceVersion.current === version) {
        requestLocks.current.delete(section);
        setPending((current) => ({ ...current, [section]: false }));
      }
    }
  }
  function undo(section: Section) {
    const old = previous[section];
    if (!old) return;
    setRelease((current) =>
      current
        ? {
            ...current,
            kit: { ...current.kit, [section]: old.kit[section] },
            selectedTitleId:
              section === "titles"
                ? old.selectedTitleId
                : current.selectedTitleId,
            updatedAt: new Date().toISOString(),
          }
        : current,
    );
    setPrevious((current) => ({ ...current, [section]: undefined }));
    setDirty(true);
    setNotice("Previous section restored.");
  }
  function persist(next: SavedRelease[]): boolean {
    if (
      historyDamaged.current &&
      !window.confirm(
        "Replace unreadable history with this release list? The old browser history will be overwritten.",
      )
    )
      return false;
    try {
      saveHistory(next);
      setHistory(next);
      setStorageError("");
      historyDamaged.current = false;
      return true;
    } catch {
      setStorageError(
        "Could not save to this browser. Storage may be full or unavailable. Export your release to keep a copy.",
      );
      return false;
    }
  }
  function save() {
    if (!release) return;
    try {
      const parsed = savedReleaseSchema.safeParse(release);
      if (!parsed.success) {
        setNotice(`Check your edits: ${parsed.error.issues[0].message}`);
        return;
      }
      if (
        persist(
          upsertRelease(history, {
            ...parsed.data,
            updatedAt: new Date().toISOString(),
          }),
        )
      ) {
        setDirty(false);
        setNotice("Release saved in this browser.");
      }
    } catch (failure) {
      setNotice(message(failure));
    }
  }
  function rename(item: SavedRelease) {
    const name = window.prompt("Release name", item.brief.releaseName);
    if (name === null) return;
    if (!name.trim() || name.trim().length > 120) {
      setNotice("Use a release name between 1 and 120 characters.");
      return;
    }
    const updated = {
      ...item,
      brief: { ...item.brief, releaseName: name.trim() },
      updatedAt: new Date().toISOString(),
    };
    if (
      persist(
        history.map((entry) => (entry.id === item.id ? updated : entry)),
      ) &&
      release?.id === item.id
    ) {
      setRelease((current) =>
        current
          ? {
              ...current,
              brief: { ...current.brief, releaseName: name.trim() },
            }
          : current,
      );
      setBrief((current) => ({ ...current, releaseName: name.trim() }));
    }
  }
  function duplicate(item: SavedRelease) {
    const now = new Date().toISOString();
    const next = {
      ...item,
      id: crypto.randomUUID(),
      brief: {
        ...item.brief,
        releaseName: `${item.brief.releaseName.slice(0, 110)} (copy)`,
      },
      createdAt: now,
      updatedAt: now,
    };
    try {
      if (persist(upsertRelease(history, next)))
        setNotice("Release duplicated.");
    } catch (failure) {
      setNotice(message(failure));
    }
  }
  function remove(item: SavedRelease) {
    if (
      window.confirm(
        `Delete “${item.brief.releaseName || "Untitled release"}” from browser history?`,
      ) &&
      persist(history.filter((entry) => entry.id !== item.id))
    ) {
      if (release?.id === item.id) setDirty(true);
      setNotice(
        "Release deleted from history. Any open copy remains in the workspace.",
      );
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice(
        "Clipboard access was blocked. Select the text and use Ctrl+C, or download the text export.",
      );
    }
  }
  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace">
        Skip to workspace
      </a>
      <aside
        className={`sidebar ${sidebar ? "is-open" : ""}`}
        aria-label="Release history"
      >
        <div className="brand">
          <AudioLines size={25} />
          <span>
            StudioPilot<small>From concept to release.</small>
          </span>
          <button
            className="icon-button mobile-only"
            aria-label="Close history"
            onClick={() => setSidebar(false)}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
        <button
          className="new-release"
          onClick={() => open(null)}
          disabled={busy}
        >
          <Plus size={17} />
          New release
        </button>
        <div className="sidebar-heading">
          <span>YOUR RELEASES</span>
          <span>{history.length}</span>
        </div>
        <div className="history-list">
          {history.length ? (
            history.map((item) => (
              <div
                className={`history-item ${release?.id === item.id ? "active" : ""}`}
                key={item.id}
              >
                <button
                  className="history-open"
                  onClick={() => open(item)}
                  disabled={busy}
                >
                  <FileText size={16} />
                  <span>
                    <strong>
                      {item.brief.releaseName || "Untitled release"}
                    </strong>
                    <small>
                      {item.brief.contentType} ·{" "}
                      {new Date(item.updatedAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </small>
                    <small className="concept-preview">
                      {item.brief.concept}
                    </small>
                  </span>
                </button>
                <details
                  className="history-menu"
                  name="release-actions"
                  onClick={(event) => {
                    if ((event.target as HTMLElement).closest("button"))
                      event.currentTarget.open = false;
                  }}
                >
                  <summary aria-label={`Actions for ${item.brief.releaseName}`}>
                    <MoreHorizontal size={16} />
                  </summary>
                  <div>
                    <button onClick={() => rename(item)}>Rename</button>
                    <button onClick={() => duplicate(item)}>Duplicate</button>
                    <button onClick={() => remove(item)}>Delete</button>
                  </div>
                </details>
              </div>
            ))
          ) : (
            <p className="history-empty">
              Your saved releases will live here.
              <br />
              Start with an idea.
            </p>
          )}
        </div>
        <div className="sidebar-footer">
          <FolderOpen size={16} />
          <p>
            Stored in this browser only.
            <br />
            Export a copy to keep it safe.
          </p>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button mobile-only"
              aria-label="Open history"
              onClick={() => setSidebar(true)}
            >
              <PanelLeft size={18} />
            </button>
            <span>Workspace</span>
            <span className="divider">/</span>
            <strong>{release?.brief.releaseName || "New release"}</strong>
            {dirty && <span className="unsaved">Unsaved</span>}
          </div>
          <span className="mode-label">
            {liveConfigured ? "Live AI available" : "Demo workspace"}
          </span>
        </header>
        <main id="workspace" tabIndex={-1}>
          <div className="workspace-heading">
            <div>
              <span className="eyebrow">RELEASE WORKSPACE</span>
              <h1>
                {release
                  ? "Make it release-ready."
                  : "Prepare your next release."}
              </h1>
              <p>Turn a song or film concept into content worth sharing.</p>
            </div>
            {release && (
              <div className="toolbar">
                <button className="secondary" onClick={save} disabled={busy}>
                  <Save size={15} />
                  Save
                </button>
                <button
                  className="icon-button"
                  aria-label="Copy release kit"
                  onClick={() => copy(formatRelease(release))}
                >
                  <Copy size={17} />
                </button>
                <details className="export-menu">
                  <summary>
                    <Download size={16} />
                    Export
                  </summary>
                  <div>
                    <button
                      onClick={() => {
                        downloadRelease(release, "txt");
                        setNotice("Text export completed.");
                      }}
                    >
                      Download .txt
                    </button>
                    <button
                      onClick={() => {
                        downloadRelease(release, "json");
                        setNotice("JSON export completed.");
                      }}
                    >
                      Download .json
                    </button>
                  </div>
                </details>
              </div>
            )}
          </div>
          {storageError && (
            <p className="storage-warning" role="alert">
              {storageError}
            </p>
          )}
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button
                aria-label="Dismiss notification"
                onClick={() => setNotice("")}
              >
                ×
              </button>
            </div>
          )}
          <div className="workspace-grid">
            <BriefForm
              brief={brief}
              onChange={setBrief}
              onGenerate={generate}
              busy={busy}
              error={error}
              liveConfigured={liveConfigured}
            />
            <div className="output-panel" aria-busy={busy}>
              <div className="panel-heading output-heading">
                <div>
                  <span className="eyebrow">THE RELEASE KIT</span>
                  <h2>
                    {release
                      ? release.brief.releaseName || "Untitled release"
                      : "Your ideas, ready to share."}
                  </h2>
                </div>
                {release && (
                  <span className="source-label">
                    {release.source === "demo" ? "Demo example" : "AI draft"}
                  </span>
                )}
              </div>
              {busy && (
                <div className="generation-status" role="status">
                  <LoaderCircle size={18} className="spin" />
                  Preparing your release kit… Your existing content is kept
                  until the new kit is ready.
                </div>
              )}
              {release ? (
                <fieldset className="editor-lock" disabled={busy}>
                  <KitEditor
                    key={release.id}
                    release={release}
                    onChange={changeKit}
                    onSelect={(id) => {
                      setRelease((current) =>
                        current ? { ...current, selectedTitleId: id } : current,
                      );
                      setDirty(true);
                    }}
                    copy={copy}
                    regenerate={regenerate}
                    pending={pending}
                    errors={sectionErrors}
                    undo={undo}
                    undoable={Object.fromEntries(
                      Object.entries(previous).map(([key, value]) => [
                        key,
                        Boolean(value),
                      ]),
                    )}
                  />
                </fieldset>
              ) : (
                <div className="empty-output">
                  <div className="empty-icon">
                    <FileText size={28} strokeWidth={1.3} />
                  </div>
                  <h3>A good release starts with a clear idea.</h3>
                  <p>
                    Add your concept on the left. We’ll help shape the words
                    that introduce it to the world.
                  </p>
                  <div className="output-checklist">
                    <span>5 title directions</span>
                    <span>YouTube description</span>
                    <span>Relevant hashtags</span>
                    <span>Thumbnail text</span>
                    <span>Social caption</span>
                  </div>
                  {demoEnabled && (
                    <div className="examples">
                      <div className="examples-heading">
                        <h4>Start with an example</h4>
                        <span>No API key needed</span>
                      </div>
                      {demoOptions.map((option) => (
                        <button
                          disabled={busy}
                          key={option.index}
                          onClick={() => {
                            open(loadDemo(option.index));
                            setNotice(
                              "Editable demo example loaded. This content is prewritten, not generated live.",
                            );
                          }}
                        >
                          <span className="example-icon">
                            {option.type === "Short Film" ? (
                              <FileText size={18} />
                            ) : (
                              <AudioLines size={18} />
                            )}
                          </span>
                          <span>
                            <strong>{option.name}</strong>
                            <small>
                              {option.type} · {option.genre}
                            </small>
                          </span>
                          <Plus size={16} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <footer className="workspace-footer">
            <span>Built for the moments before release.</span>
            <span>Review the details. Keep your voice.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
