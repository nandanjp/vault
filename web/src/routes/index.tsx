import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { sessionQuery } from "@/lib/session.ts";
import { publicPhotosQuery } from "@/public/api.ts";
import { PublicViewer } from "@/public/viewer.tsx";
import { Wall } from "@/public/wall.tsx";
import { Logo } from "@/shell/logo.tsx";
import { RoughPaths } from "@/sketch/rough.tsx";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ photo: z.string().optional() }),
  component: Landing,
});

// Three empty frames on a wall, for a wall with nothing on it yet.
const FRAMES = [
  { x: 14, y: 34, w: 120, h: 150, tilt: -3, seed: 5 },
  { x: 160, y: 12, w: 170, h: 120, tilt: 2, seed: 8 },
  { x: 356, y: 44, w: 110, h: 140, tilt: -1.5, seed: 13 },
];

function Header() {
  const session = useQuery(sessionQuery);
  return (
    <header className="mx-auto flex w-full max-w-[1500px] items-baseline gap-4 px-1 pt-8 pb-8">
      <div className="min-w-0 flex-1">
        <h1 className="flex items-center gap-3 text-display text-ink">
          <Logo className="size-[0.8em]" />
          vault
        </h1>
        <p className="mt-2 text-ink-secondary">Photographs by Nandan Patel.</p>
      </div>
      {/* Said once the answer is known, so it does not flip after loading. */}
      {session.data !== undefined && (
        <Link to={session.data.owner ? "/library" : "/login"} className="shrink-0 text-sm text-ink-tertiary hover:text-ink-secondary">
          {session.data.owner ? "Open the library" : "Sign in"}
        </Link>
      )}
    </header>
  );
}

function Landing() {
  const { photo } = Route.useSearch();
  const navigate = useNavigate();
  const photos = useQuery(publicPhotosQuery);

  if (photos.data === undefined) return null;

  if (photos.data.length === 0) {
    return (
      <main className="px-5 sm:px-8">
        <Header />
        <div className="mx-auto flex max-w-2xl flex-col items-center pt-[12dvh] text-center">
          <svg viewBox="0 0 480 200" aria-hidden className="w-full max-w-md overflow-visible text-ink-tertiary">
            {FRAMES.map((f) => (
              <g key={f.seed} transform={`rotate(${f.tilt} ${f.x + f.w / 2} ${f.y + f.h / 2})`}>
                <RoughPaths shape={{ kind: "rect", x: f.x, y: f.y, w: f.w, h: f.h }} pen={{ seed: f.seed }} />
              </g>
            ))}
          </svg>
          <p className="mt-6 font-hand text-2xl text-ink-secondary">The wall is still bare.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="px-5 sm:px-8">
      <Wall photos={photos.data} header={<Header />} />
      {photo !== undefined && (
        <PublicViewer
          id={photo}
          photos={photos.data}
          // Stepping replaces the entry, so Back returns to the wall in one press.
          onShow={(id) => void navigate({ to: "/", search: { photo: id }, replace: true })}
          onClose={() => void navigate({ to: "/", search: {} })}
        />
      )}
    </main>
  );
}
