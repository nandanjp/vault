import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { isFirstLoad } from "@/lib/first-load.ts";
import { sessionQuery } from "@/lib/session.ts";
import { monthCaption, publicPhotosQuery, type PublicPhoto } from "@/public/api.ts";
import { PublicViewer } from "@/public/viewer.tsx";
import { Wall } from "@/public/wall.tsx";
import { Wordmark } from "@/shell/logo.tsx";
import { RoughPaths } from "@kujoforall/paper-ui/sketch";
import { Button, TAG_COLORS, ThemeToggle } from "@kujoforall/paper-ui";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ photo: z.string().optional() }),
  // Opening vault while signed in goes straight to the library: the front page is
  // for visitors. Only when vault is opened here, not when the owner comes to the
  // front page from inside the app (Front page's "View it"), and not for a link to
  // one photo, which shows that photo.
  beforeLoad: async ({ context, cause, search }) => {
    if (cause !== "enter" || !isFirstLoad() || search.photo !== undefined) return;
    const session = await context.queryClient.ensureQueryData(sessionQuery);
    if (session.owner) throw redirect({ to: "/library", replace: true });
  },
  component: Landing,
});

// Three empty frames on a wall, for a wall with nothing on it yet.
const FRAMES = [
  { x: 14, y: 34, w: 120, h: 150, tilt: -3, seed: 5 },
  { x: 160, y: 12, w: 170, h: 120, tilt: 2, seed: 8 },
  { x: 356, y: 44, w: 110, h: 140, tilt: -1.5, seed: 13 },
];

/* The bar every page of an application has: who this is, and the two things
   a visitor can do about it. */
function Bar() {
  const session = useQuery(sessionQuery);
  return (
    <nav aria-label="Site" className="mx-auto flex h-14 w-full max-w-[1500px] items-center gap-2">
      <Wordmark className="min-w-0 flex-1 text-body" />
      <ThemeToggle />
      {/* Said once the answer is known, so it does not flip after loading. */}
      {session.data !== undefined && (
        <Button asChild>
          <Link to={session.data.owner ? "/library" : "/login"}>{session.data.owner ? "Open the library" : "Sign in"}</Link>
        </Button>
      )}
    </nav>
  );
}

function Intro({ photos }: { photos: PublicPhoto[] }) {
  // The list is newest-published first, which is not newest-taken; find that.
  const latest = photos.reduce<PublicPhoto | undefined>(
    (best, photo) => (photo.takenMonth !== null && (best === undefined || photo.takenMonth > best.takenMonth!) ? photo : best),
    undefined,
  );
  return (
    <header className="mx-auto w-full max-w-[1500px] pt-6 pb-8 sm:pt-10">
      <h1 className="max-w-4xl text-display text-ink">Photographs by Nandan Patel</h1>
      {photos.length > 0 && (
        <p className="mt-3 text-ink-secondary">
          {photos.length.toLocaleString()} on the wall{latest !== undefined && `, the most recent from ${monthCaption(latest)}`}.
        </p>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mx-auto mt-16 mb-8 flex w-full max-w-[1500px] flex-wrap items-center gap-x-6 gap-y-4 rounded-[20px] bg-surface-sunken px-6 py-6">
      <div className="min-w-0 flex-1">
        <Wordmark />
        <p className="mt-1.5 text-sm text-ink-secondary">A personal photo library, kept on a computer at home.</p>
      </div>
      {/* The nine colours the wall's tape and dots are cut from. */}
      <ul aria-hidden className="flex gap-1.5">
        {TAG_COLORS.map((color) => (
          <li key={color} className="size-3 rounded-full" style={{ backgroundColor: `var(--tag-${color}-ink)` }} />
        ))}
      </ul>
    </footer>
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
        <Bar />
        <Intro photos={[]} />
        <div className="mx-auto flex max-w-2xl flex-col items-center rounded-[28px] bg-surface-sunken px-6 py-16 text-center">
          <svg viewBox="0 0 480 200" aria-hidden className="w-full max-w-md overflow-visible text-ink-tertiary">
            {FRAMES.map((f) => (
              <g key={f.seed} transform={`rotate(${f.tilt} ${f.x + f.w / 2} ${f.y + f.h / 2})`}>
                <RoughPaths shape={{ kind: "rect", x: f.x, y: f.y, w: f.w, h: f.h }} pen={{ seed: f.seed }} />
              </g>
            ))}
          </svg>
          <p className="mt-6 font-hand text-2xl text-ink-secondary">The wall is still bare.</p>
        </div>
        <Footer />
      </main>
    );
  }

  return (
    <main className="px-5 sm:px-8">
      <Wall
        photos={photos.data}
        header={
          <>
            <Bar />
            <Intro photos={photos.data} />
          </>
        }
      />
      <Footer />
      {photo !== undefined && (
        <PublicViewer
          id={photo}
          photos={photos.data}
          // Stepping replaces the entry, so Back returns to the wall in one press.
          onShow={(id) => void navigate({ to: "/", search: { photo: id }, replace: true })}
          onClose={() => void navigate({ to: "/", search: {}, viewTransition: true })}
        />
      )}
    </main>
  );
}
