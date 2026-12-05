import { cn } from "@kujoforall/paper-ui/lib/utils";

/* The mark: a print with a lens in it. A rounded frame, a ring and a dot, in
   the accent, so it takes the colour theme with everything else. The same
   shapes are the favicon. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-6 shrink-0 text-accent", className)}>
      <rect x="2" y="2" width="28" height="28" rx="8" fill="currentColor" />
      <circle cx="16" cy="16" r="7.25" fill="none" stroke="var(--accent-ink)" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="2.5" fill="var(--accent-ink)" />
      <circle cx="24" cy="8" r="1.5" fill="var(--accent-ink)" />
    </svg>
  );
}

/** The mark and the name together, as they appear wherever the app names itself. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold text-ink", className)}>
      <Logo />
      vault
    </span>
  );
}
