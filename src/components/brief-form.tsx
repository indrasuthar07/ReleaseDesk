import {
  Film,
  Music2,
  Clapperboard,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";
import { emptyBrief, type ReleaseBrief } from "@/lib/schemas";

type Props = {
  brief: ReleaseBrief;
  onChange: (brief: ReleaseBrief) => void;
  onGenerate: () => void;
  busy: boolean;
  error: string;
  liveConfigured: boolean;
};
export function BriefForm({
  brief,
  onChange,
  onGenerate,
  busy,
  error,
  liveConfigured,
}: Props) {
  const set = (key: keyof ReleaseBrief, value: string) =>
    onChange({ ...brief, [key]: value });
  const field = (
    key: keyof ReleaseBrief,
    label: string,
    placeholder: string,
    maxLength = 120,
  ) => (
    <label className="field" key={key}>
      {label}
      <input
        value={brief[key]}
        onChange={(event) => set(key, event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={busy}
      />
    </label>
  );
  return (
    <form
      className="brief"
      onSubmit={(event) => {
        event.preventDefault();
        onGenerate();
      }}
    >
      <div className="panel-heading">
        <div>
          <span className="eyebrow">THE STARTING POINT</span>
          <h2>Release brief</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Reset brief"
          disabled={busy}
          onClick={() => {
            if (
              window.confirm(
                "Reset the release brief? Your existing kit will remain available.",
              )
            )
              onChange({ ...emptyBrief });
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <fieldset className="type-picker" disabled={busy}>
        <legend>What are you releasing?</legend>
        {(["Song", "Short Film", "Music Video"] as const).map((type, index) => {
          const Icon = [Music2, Film, Clapperboard][index];
          return (
            <label
              key={type}
              className={brief.contentType === type ? "chosen" : ""}
            >
              <input
                type="radio"
                name="contentType"
                value={type}
                checked={brief.contentType === type}
                onChange={() => set("contentType", type)}
              />
              <Icon size={18} />
              <span>{type}</span>
            </label>
          );
        })}
      </fieldset>
      {field("releaseName", "Release name", "Give it a working title")}
      <label className="field">
        Creative concept <span className="required">Required</span>
        <textarea
          id="concept"
          value={brief.concept}
          onChange={(event) => set("concept", event.target.value)}
          placeholder="What's the story, feeling or idea behind your release?"
          rows={6}
          maxLength={2000}
          minLength={10}
          required
          disabled={busy}
          aria-describedby="concept-help"
        />
      </label>
      <div className="field-help" id="concept-help">
        <span>A little context goes a long way.</span>
        <span>{brief.concept.length}/2000</span>
      </div>
      <div className="field-pair">
        {field("language", "Language", "English", 80)}
        {field("tone", "Tone", "Cinematic", 80)}
      </div>
      <details className="advanced">
        <summary>
          More creative direction <span>Optional</span>
        </summary>
        <div className="advanced-fields">
          {field(
            "creator",
            "Artist or creator",
            "Only real names you want included",
          )}
          {field("genre", "Genre", "e.g. Indie romance", 100)}
          {field("mood", "Mood", "e.g. Nostalgic, hopeful", 100)}
          {field(
            "audience",
            "Target audience",
            "Who is this release for?",
            200,
          )}
          {(
            [
              ["context", "Additional context", 1500],
              ["credits", "Credits", 1500],
              ["links", "Release or streaming links", 2000],
            ] as const
          ).map(([key, label, max]) => (
            <label className="field" key={key}>
              {label}
              <textarea
                value={brief[key]}
                onChange={(event) => set(key, event.target.value)}
                rows={3}
                maxLength={max}
                disabled={busy}
                placeholder={
                  key === "links"
                    ? "https://… (one URL per line)"
                    : "Include only details you want published"
                }
              />
            </label>
          ))}
        </div>
      </details>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary generate" disabled={busy} type="submit">
        {busy ? (
          <>
            <LoaderCircle size={18} className="spin" />
            Preparing your release kit…
          </>
        ) : (
          "Generate release kit"
        )}
      </button>
      <p className="small muted">
        {liveConfigured
          ? "Generated with Gemini. Review every detail before publishing."
          : "Live generation needs a Gemini key. Explore an editable example to try the workspace."}
      </p>
    </form>
  );
}
