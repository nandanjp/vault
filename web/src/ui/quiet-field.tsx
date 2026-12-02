import { useEffect, useState } from "react";

/* A heading that is also its own editor: no box until it is focused, saved
   when focus leaves or Enter is pressed, put back with Escape. */
export function QuietField({
  value,
  onSave,
  label,
  placeholder,
  className,
}: {
  value: string;
  onSave: (next: string) => void;
  label: string;
  placeholder?: string;
  className: string;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  return (
    <input
      aria-label={label}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const next = draft.trim();
        if (next !== value) onSave(next);
        setDraft(next === "" && placeholder === undefined ? value : next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(value);
          // After the state is back, so the blur saves nothing.
          const input = e.currentTarget;
          setTimeout(() => input.blur());
        }
      }}
      className={`-mx-1.5 w-full truncate rounded-control bg-transparent px-1.5 outline-none placeholder:text-ink-tertiary hover:bg-tint-hover focus:bg-tint-hover ${className}`}
    />
  );
}
