import type { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";

/* Every page in the app sits in this: one width and one set of margins, so
   moving between Library, Albums and Moods does not shift the left edge. */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-[1500px] px-5 pt-10 pb-24 @4xl:px-10", className)}>{children}</div>;
}

/** A page's name and the line under it, with room on the right for its actions. */
export function PageHeader({ title, lead, note, actions }: { title: ReactNode; lead?: ReactNode; note?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-display text-ink">{title}</h1>
        {lead !== undefined && <p className="mt-2 text-ink-secondary">{lead}</p>}
        {note !== undefined && <p className="mt-2 max-w-2xl text-sm text-ink-tertiary">{note}</p>}
      </div>
      {actions !== undefined && <div className="flex shrink-0 items-center gap-1 pb-1">{actions}</div>}
    </header>
  );
}
