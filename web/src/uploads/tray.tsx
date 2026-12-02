import { Check, ChevronDown, CircleAlert, CopyCheck, Maximize2, RotateCw, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils.ts";
import { Button } from "@/ui/button.tsx";
import { Tooltip } from "@/ui/tooltip.tsx";
import { openUpload, useUploadDialog } from "./modal-store.ts";
import { clearSettled, isActive, retry, useUploads, type Upload } from "./store.ts";

const WORDS: Partial<Record<Upload["state"], string>> = {
  waiting: "Waiting",
  hashing: "Checking",
  hashed: "Checking",
  queued: "Queued",
  retrying: "Waiting",
  processing: "Processing",
};

function Row({ upload }: { upload: Upload }) {
  const { state } = upload;
  const problem = state === "failed" || state === "rejected";

  return (
    <li className="group flex min-h-9 items-center gap-2 px-3 py-1.5">
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm", problem ? "text-ink" : state === "ready" || state === "duplicate" ? "text-ink-secondary" : "text-ink")}>
          {upload.name}
        </p>
        {state === "uploading" && (
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-tint-active">
            <div className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${upload.progress * 100}%` }} />
          </div>
        )}
        {upload.message !== undefined && (
          <p className={cn("truncate text-caption", problem ? "text-danger" : "text-ink-tertiary")}>{upload.message}</p>
        )}
      </div>

      <div className="flex shrink-0 items-center text-caption text-ink-tertiary tabular-nums">
        {state === "uploading" && `${Math.round(upload.progress * 100)}%`}
        {WORDS[state]}
        {state === "ready" &&
          (upload.photoId !== undefined ? (
            // The first sight of the photo in the app: its own thumbnail.
            <img src={`/media/${upload.photoId}/thumb`} alt="" className="size-6 rounded-[3px] object-cover" />
          ) : (
            <Check className="size-4 text-tag-green-ink" />
          ))}
        {state === "duplicate" && <CopyCheck className="size-4" />}
        {state === "rejected" && <CircleAlert className="size-4 text-danger" />}
        {state === "failed" && (
          <Tooltip content="Try again">
            <Button variant="ghost" size="icon-sm" aria-label={`Retry ${upload.name}`} onClick={() => retry(upload.key)}>
              <RotateCw />
            </Button>
          </Tooltip>
        )}
      </div>
    </li>
  );
}

function headline(uploads: Upload[]): string {
  const count = (...states: Upload["state"][]) => uploads.filter((u) => states.includes(u.state)).length;
  const sending = uploads.filter((u) => isActive(u.state)).length;
  const total = uploads.length - count("rejected");
  const photos = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

  if (sending > 0) return `Uploading ${total - sending + 1} of ${total}`;
  if (count("processing") > 0) return `Processing ${photos(count("processing"))}`;
  const added = count("ready");
  const problems = count("failed", "rejected");
  if (problems > 0) return added > 0 ? `${photos(added)} added, ${problems} not` : `${problems} of ${uploads.length} did not upload`;
  if (added === 0) return "Already in the library";
  return `${photos(added)} added`;
}

/* Progress for the batch in flight, in the corner where it stays out of the
   way of the library. Present only while there is something to report. */
export function UploadTray() {
  const uploads = useUploads();
  const dialog = useUploadDialog();
  const [open, setOpen] = useState(false);
  // The dialog shows the same thing larger; the tray is for when it is shut.
  if (uploads.length === 0 || dialog.open) return null;

  const busy = uploads.some((u) => isActive(u.state) || u.state === "processing");
  // Bytes, so one large file does not count the same as one small one.
  const wanted = uploads.filter((u) => u.state !== "rejected");
  const total = wanted.reduce((sum, u) => sum + u.size, 0);
  const sent = wanted.reduce((sum, u) => sum + u.size * (isActive(u.state) ? u.progress : 1), 0);

  return (
    <section
      aria-label="Uploads"
      className="fixed right-4 bottom-4 z-40 flex max-h-[min(28rem,calc(100dvh-2rem))] w-[min(22rem,calc(100vw-2rem))] animate-slide-in flex-col rounded-overlay bg-surface-overlay shadow-popover"
    >
      <header className="flex h-11 shrink-0 items-center gap-1 pr-1.5 pl-3">
        <h2 className="min-w-0 flex-1 truncate text-sm font-medium text-ink" aria-live="polite">
          {headline(uploads)}
        </h2>
        <Button variant="ghost" size="icon-sm" aria-label="Open the upload window" onClick={() => openUpload()}>
          <Maximize2 />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={open ? "Hide the list" : "Show the list"} aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronDown className={cn("transition-transform duration-100", !open && "rotate-180")} />
        </Button>
        {!busy && (
          <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={clearSettled}>
            <X />
          </Button>
        )}
      </header>

      {busy && (
        <div className="mx-3 mb-2 h-1 shrink-0 overflow-hidden rounded-full bg-tint-active" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={total === 0 ? 0 : Math.round((sent / total) * 100)}>
          <div className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${total === 0 ? 0 : (sent / total) * 100}%` }} />
        </div>
      )}

      {open && (
        <ul className="min-h-0 flex-1 overflow-y-auto pb-1.5 shadow-[inset_0_1px_0_var(--hairline)]">
          {uploads.map((upload) => (
            <Row key={upload.key} upload={upload} />
          ))}
        </ul>
      )}
    </section>
  );
}
