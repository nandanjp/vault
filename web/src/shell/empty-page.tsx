import type { ReactNode } from "react";
import { RoughBox } from "@/sketch/rough.tsx";

/* A destination with nothing in it yet: the title, what will live here, and a
   hand-drawn frame standing where the content will be. */
export function EmptyPage({ title, lead, note, seed }: { title: string; lead: string; note: ReactNode; seed: number }) {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 pt-10 pb-24 @4xl:px-12">
      <h1 className="text-title text-ink">{title}</h1>
      <p className="mt-1 text-ink-secondary">{lead}</p>
      <RoughBox pen={{ seed, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-10">
        <p className="px-6 py-16 text-center font-hand text-2xl text-ink-secondary">{note}</p>
      </RoughBox>
    </div>
  );
}
