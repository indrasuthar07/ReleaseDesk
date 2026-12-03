import { Copy, RotateCcw, Check, Plus, X, Undo2 } from "lucide-react";
import { useState } from "react";
import {
  normalizeHashtags,
  type ReleaseKit,
  type SavedRelease,
  type Section,
} from "@/lib/schemas";

export const sectionLabels: Record<Section, string> = {
  titles: "YouTube titles",
  description: "YouTube description",
  hashtags: "Hashtags",
  thumbnailTexts: "Thumbnail text",
  socialCaption: "Social caption",
};
type Props = {
  release: SavedRelease;
  onChange: (kit: ReleaseKit) => void;
  onSelect: (id: string) => void;
  copy: (text: string) => void;
  regenerate: (section: Section, refinement: string) => void;
  pending: Partial<Record<Section, boolean>>;
  errors: Partial<Record<Section, string>>;
  undo: (section: Section) => void;
  undoable: Partial<Record<Section, boolean>>;
};
export function KitEditor({
  release,
  onChange,
  onSelect,
  copy,
  regenerate,
  pending,
  errors,
  undo,
  undoable,
}: Props) {
  const [tab, setTab] = useState<"YouTube" | "Social" | "Preview">("YouTube");
  const [refine, setRefine] = useState<Section | null>(null);
  const [instruction, setInstruction] = useState("");
  const [newTag, setNewTag] = useState("");
  const [tagError, setTagError] = useState("");
  const { kit, brief } = release;
  const update = <K extends Section>(key: K, value: ReleaseKit[K]) =>
    onChange({ ...kit, [key]: value });
  const sectionText = (section: Section) =>
    section === "titles"
      ? kit.titles.map((title) => title.text).join("\n")
      : section === "hashtags"
        ? kit.hashtags.join(" ")
        : section === "thumbnailTexts"
          ? kit.thumbnailTexts.join("\n")
          : kit[section];
  const header = (section: Section, hint: string) => (
    <>
      <div className="section-heading">
        <div>
          <h3>{sectionLabels[section]}</h3>
          <p className="small muted">{hint}</p>
        </div>
        <div className="actions">
          {undoable[section] && (
            <button
              className="icon-button"
              aria-label={`Undo ${sectionLabels[section]} regeneration`}
              disabled={pending[section]}
              onClick={() => undo(section)}
            >
              <Undo2 size={16} />
            </button>
          )}
          <button
            className="icon-button"
            aria-label={`Copy ${sectionLabels[section]}`}
            onClick={() => copy(sectionText(section))}
          >
            <Copy size={16} />
          </button>
          <button
            className="icon-button"
            aria-label={`Regenerate ${sectionLabels[section]}`}
            disabled={pending[section]}
            onClick={() => {
              setRefine(refine === section ? null : section);
              setInstruction("");
            }}
          >
            <RotateCcw size={16} className={pending[section] ? "spin" : ""} />
          </button>
        </div>
      </div>
      {refine === section && (
        <form
          className="refinement"
          onSubmit={(event) => {
            event.preventDefault();
            regenerate(section, instruction);
            setRefine(null);
          }}
        >
          <label className="field">
            Refine this section
            <input
              value={instruction}
              onChange={(event) => setInstruction(event.target.value)}
              maxLength={500}
              placeholder="e.g. Make it warmer and less promotional"
            />
          </label>
          <p className="small muted">
            Replaces this section. Use Undo to restore your previous version.
          </p>
          <button className="secondary" disabled={pending[section]}>
            Regenerate section
          </button>
        </form>
      )}
      {pending[section] && (
        <p role="status" className="small muted">
          Preparing {sectionLabels[section].toLowerCase()}…
        </p>
      )}
      {errors[section] && (
        <p role="alert" className="error">
          {errors[section]}
        </p>
      )}
    </>
  );
  return (
    <div className="kit-editor">
      <nav className="tabs" aria-label="Release content">
        {(["YouTube", "Social", "Preview"] as const).map((name) => (
          <button
            key={name}
            aria-current={tab === name ? "page" : undefined}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </nav>
      {tab === "YouTube" && (
        <>
          <section className="editor-section">
            {header(
              "titles",
              "Five directions. Choose the one that feels right.",
            )}
            <div className="title-list">
              {kit.titles.map((title, index) => (
                <div
                  className={`title-row ${release.selectedTitleId === title.id ? "selected" : ""}`}
                  key={title.id}
                >
                  <button
                    className="select-title"
                    aria-label={`Select title ${index + 1}`}
                    aria-pressed={release.selectedTitleId === title.id}
                    onClick={() => onSelect(title.id)}
                  >
                    {release.selectedTitleId === title.id ? (
                      <Check size={15} />
                    ) : (
                      index + 1
                    )}
                  </button>
                  <div className="title-body">
                    <label htmlFor={`title-${title.id}`} className="approach">
                      {title.approach}
                    </label>
                    <textarea
                      id={`title-${title.id}`}
                      aria-label={`Title ${index + 1}`}
                      rows={2}
                      value={title.text}
                      maxLength={100}
                      disabled={pending.titles}
                      onChange={(event) =>
                        update(
                          "titles",
                          kit.titles.map((item) =>
                            item.id === title.id
                              ? { ...item, text: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                    <span className="count">{title.text.length}/100</span>
                  </div>
                  <button
                    className="icon-button"
                    aria-label={`Copy title ${index + 1}`}
                    onClick={() => copy(title.text)}
                  >
                    <Copy size={15} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section className="editor-section">
            {header(
              "description",
              "Ready to paste, with room for your own voice.",
            )}
            <textarea
              className="output-text"
              aria-label="YouTube description"
              value={kit.description}
              maxLength={5000}
              rows={10}
              disabled={pending.description}
              onChange={(event) => update("description", event.target.value)}
            />
            <div className="count">{kit.description.length}/5000</div>
          </section>
          <section className="editor-section">
            {header("hashtags", "Keep the tags specific to your release.")}
            <div className="tags">
              {kit.hashtags.map((tag, index) => (
                <div className="tag" key={index}>
                  <input
                    aria-label={`Hashtag ${index + 1}`}
                    value={tag}
                    maxLength={80}
                    disabled={pending.hashtags}
                    onChange={(event) =>
                      update(
                        "hashtags",
                        kit.hashtags.map((item, i) =>
                          i === index ? event.target.value : item,
                        ),
                      )
                    }
                    style={{
                      width: `${Math.min(24, Math.max(6, tag.length))}ch`,
                    }}
                  />
                  <button
                    className="icon-button"
                    aria-label={`Copy hashtag ${index + 1}`}
                    onClick={() => copy(tag)}
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    className="icon-button"
                    aria-label={`Remove hashtag ${index + 1}`}
                    disabled={pending.hashtags}
                    onClick={() =>
                      update(
                        "hashtags",
                        kit.hashtags.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
            <form
              className="add-tag"
              onSubmit={(event) => {
                event.preventDefault();
                const normalized = normalizeHashtags([newTag])[0];
                if (!normalized || !/^#[\p{L}\p{N}_]+$/u.test(normalized)) {
                  setTagError(
                    "Use letters, numbers or underscores without spaces.",
                  );
                  return;
                }
                if (
                  kit.hashtags.some(
                    (tag) => tag.toLowerCase() === normalized.toLowerCase(),
                  )
                ) {
                  setTagError("This hashtag is already included.");
                  return;
                }
                update("hashtags", [...kit.hashtags, normalized]);
                setNewTag("");
                setTagError("");
              }}
            >
              <input
                aria-label="New hashtag"
                placeholder="Add a hashtag"
                value={newTag}
                maxLength={79}
                onChange={(event) => setNewTag(event.target.value)}
              />
              <button
                className="secondary"
                disabled={
                  !newTag.trim() ||
                  kit.hashtags.length >= 15 ||
                  pending.hashtags
                }
              >
                <Plus size={14} />
                Add
              </button>
            </form>
            {tagError && (
              <p className="error" role="alert">
                {tagError}
              </p>
            )}
          </section>
          <section className="editor-section">
            {header(
              "thumbnailTexts",
              "Short text for your thumbnail designer.",
            )}
            <div className="thumbnail-options">
              {kit.thumbnailTexts.map((text, index) => (
                <label key={index}>
                  Option {index + 1}
                  <textarea
                    aria-label={`Thumbnail text ${index + 1}`}
                    value={text}
                    maxLength={100}
                    rows={2}
                    disabled={pending.thumbnailTexts}
                    onChange={(event) =>
                      update(
                        "thumbnailTexts",
                        kit.thumbnailTexts.map((item, i) =>
                          i === index ? event.target.value : item,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </section>
        </>
      )}
      {tab === "Social" && (
        <section className="editor-section">
          {header(
            "socialCaption",
            "A caption for Instagram or your next social post.",
          )}
          <textarea
            className="output-text"
            aria-label="Social caption"
            value={kit.socialCaption}
            maxLength={2200}
            rows={10}
            disabled={pending.socialCaption}
            onChange={(event) => update("socialCaption", event.target.value)}
          />
          <div className="count">{kit.socialCaption.length}/2200</div>
        </section>
      )}
      {tab === "Preview" && (
        <section className="editor-section preview">
          <span className="eyebrow">YOUTUBE METADATA PREVIEW</span>
          <div className="preview-thumbnail">
            <span>{brief.contentType}</span>
            <strong>{kit.thumbnailTexts[0]}</strong>
            <small>{brief.releaseName}</small>
          </div>
          <h3>
            {kit.titles.find((title) => title.id === release.selectedTitleId)
              ?.text || kit.titles[0].text}
          </h3>
          {brief.creator && <p className="creator">{brief.creator}</p>}
          <p className="preview-description">
            {kit.description.slice(0, 500)}
            {kit.description.length > 500 ? "…" : ""}
          </p>
          <p className="preview-tags">{kit.hashtags.slice(0, 5).join(" ")}</p>
          <p className="small muted">
            Metadata preview only. Nothing is uploaded or published.
          </p>
        </section>
      )}
    </div>
  );
}
