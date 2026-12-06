import { Button, EmptyState, ErrorState, Image, Loading as Busy, Skeleton } from "@kujoforall/paper-ui";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { RoughBox } from "@kujoforall/paper-ui/sketch";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/* The kit's loading, empty and failed states, as every screen of the library
   shows them. Nothing here draws its own: an empty screen is the kit's
   EmptyState in the kit's hand-drawn dashed frame (the seed keeps each screen's
   frame its own shape), a failed load is ErrorState with Try again, and loading
   is the kit's Image waiting for its picture, in the shape of what is coming, so
   the wait looks the same from the first paint until each photo fades in. */

export function Empty({ icon, title, description, action, seed }: { icon: LucideIcon; title: string; description?: ReactNode; action?: ReactNode; seed: number }) {
  return (
    <RoughBox pen={{ seed, stroke: "var(--ink-tertiary)", dashed: true }} className="mt-2">
      <EmptyState icon={icon} title={title} description={description} action={action} />
    </RoughBox>
  );
}

export function LoadFailed({ what, error, retry }: { what: string; error: Error | null; retry: () => void }) {
  return (
    <ErrorState
      className="mt-6"
      title={`${what} could not be loaded`}
      description="The server may be restarting. Try again in a moment."
      detail={error?.message}
      action={<Button onClick={retry}>Try again</Button>}
    />
  );
}

/** Square tiles while photos load, or wider cards for albums and moods: each the kit's Image, still waiting for its picture. */
export function Loading({ shape = "tiles", label = "Loading", className }: { shape?: "tiles" | "cards"; label?: string; className?: string }) {
  return (
    <Busy
      label={label}
      className={cn(
        "mt-4 grid",
        shape === "tiles" ? "grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-1" : "grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-x-8 gap-y-12",
        className,
      )}
    >
      {Array.from({ length: shape === "tiles" ? 12 : 3 }, (_, i) => (
        <div key={i}>
          <Image src={null} alt="" pending ratio={shape === "tiles" ? "square" : 4 / 3} className={shape === "tiles" ? "rounded-small" : "rounded-surface"} />
          {shape === "cards" && <Skeleton className="mt-3 h-4 w-2/3" />}
        </div>
      ))}
    </Busy>
  );
}
