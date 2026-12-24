// The search page's switch between the two versions.
export const MODES = [
  { key: "keyword", label: "Keyword" },
  { key: "meaning", label: "Meaning" },
  { key: "blend", label: "Best of both" },
];

export default function ModeSwitch({ mode, onChange }) {
  return (
    <div className="mode-switch" role="group" aria-label="Search mode">
      {MODES.map((m) => (
        <button key={m.key} type="button" className={mode === m.key ? "on" : ""} aria-pressed={mode === m.key} onClick={() => onChange(m.key)}>
          {m.label}
        </button>
      ))}
    </div>
  );
}
