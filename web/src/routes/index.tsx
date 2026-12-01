import { createFileRoute, Link } from "@tanstack/react-router";
import { RoughPaths } from "@/sketch/rough.tsx";
import { Button } from "@/ui/button.tsx";

export const Route = createFileRoute("/")({ component: Landing });

// Three empty frames on a wall, standing in for the public photos.
const FRAMES = [
  { x: 14, y: 34, w: 120, h: 150, tilt: -3, seed: 5 },
  { x: 160, y: 12, w: 170, h: 120, tilt: 2, seed: 8 },
  { x: 356, y: 44, w: 110, h: 140, tilt: -1.5, seed: 13 },
];

function Landing() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="text-title text-ink">vault</h1>
      <p className="mt-1 text-ink-secondary">Photographs by Nandan Patel.</p>

      <svg viewBox="0 0 480 200" aria-hidden className="mt-12 w-full max-w-md overflow-visible text-ink-tertiary">
        {FRAMES.map((f) => (
          <g key={f.seed} transform={`rotate(${f.tilt} ${f.x + f.w / 2} ${f.y + f.h / 2})`}>
            <RoughPaths shape={{ kind: "rect", x: f.x, y: f.y, w: f.w, h: f.h }} pen={{ seed: f.seed }} />
          </g>
        ))}
      </svg>
      <p className="mt-6 font-hand text-2xl text-ink-secondary">The wall is still bare.</p>

      <Button asChild variant="ghost" size="sm" className="mt-10 text-ink-tertiary">
        <Link to="/library">Open the library</Link>
      </Button>
    </main>
  );
}
