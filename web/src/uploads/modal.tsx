import { useNavigate } from "@tanstack/react-router";
import { Check, CircleAlert, CopyCheck, FolderOpen, ImagePlus, Images, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@kujoforall/paper-ui/lib/utils";
import { RoughBox } from "@kujoforall/paper-ui/sketch";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle } from "@kujoforall/paper-ui";
import { pickPhotos } from "./upload-files.ts";
import { clearStaged, closeUpload, stage, unstage, useUploadDialog } from "./modal-store.ts";
import { Preview } from "./preview.tsx";
import { addFiles, clearSettled, fileOf, isActive, refusal, retry, useUploads, type Upload } from "./store.ts";

const STEPS = ["Choose", "Review", "Upload", "Done"] as const;
type Step = 0 | 1 | 2 | 3;

const megabytes = (bytes: number): string => {
  const mb = bytes / (1024 * 1024);
  return mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
};
const photosWord = (n: number): string => `${n.toLocaleString()} photo${n === 1 ? "" : "s"}`;

/* Where the four steps are. They are numbered because they are a sequence:
   each one is reached from the one before. */
function Stepper({ step }: { step: Step }) {
  return (
    <ol className="flex items-center gap-2 text-sm">
      {STEPS.map((label, index) => (
        <li key={label} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden className={cn("h-px w-5 transition-colors duration-200 sm:w-8", index <= step ? "bg-accent" : "bg-hairline-strong")} />}
          <span
            aria-current={index === step ? "step" : undefined}
            className={cn("flex items-center gap-1.5 transition-colors duration-200", index === step ? "font-medium text-ink" : index < step ? "text-ink-secondary" : "text-ink-tertiary")}
          >
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded-full text-caption font-medium tabular-nums transition-colors duration-200",
                index < step ? "bg-accent text-accent-ink" : index === step ? "bg-accent-tint text-accent-text shadow-[inset_0_0_0_1px_var(--accent)]" : "bg-tint-active text-ink-tertiary",
              )}
            >
              {index < step ? <Check className="size-3" /> : index + 1}
            </span>
            <span className="max-sm:hidden">{label}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Choose() {
  return (
    <div className="flex h-full flex-col">
      <RoughBox pen={{ seed: 71, stroke: "var(--accent)", dashed: true, strokeWidth: 1.6 }} className="min-h-0 flex-1">
        <div className="flex h-full min-h-64 flex-col items-center justify-center px-6 py-10 text-center">
          <ImagePlus className="size-9 text-accent-text" />
          <p className="mt-4 font-hand text-4xl text-accent-text">Drop photos here</p>
          <p className="mt-1 text-sm text-ink-secondary">JPEGs up to 32 MB each. A whole folder works too.</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => pickPhotos(stage)}>
              <Images />
              Choose photos
            </Button>
            <Button onClick={() => pickPhotos(stage, true)}>
              <FolderOpen />
              Choose a folder
            </Button>
          </div>
        </div>
      </RoughBox>
    </div>
  );
}

const TILES = "grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2";

function Review({ staged }: { staged: File[] }) {
  return (
    <ul className={TILES}>
      {staged.map((file) => {
        const refused = refusal(file);
        return (
          <li key={`${file.name}-${file.size}-${file.lastModified}`} className="group relative">
            <Preview file={file} className={cn("aspect-square rounded-[8px]", refused !== undefined && "opacity-40")} />
            {refused !== undefined && (
              <span className="absolute inset-x-1.5 top-1.5 flex items-start gap-1 rounded-[5px] bg-danger-tint px-1.5 py-1 text-caption text-danger backdrop-blur-sm">
                <CircleAlert className="mt-px size-3 shrink-0" />
                {refused}
              </span>
            )}
            <button
              type="button"
              aria-label={`Leave out ${file.name}`}
              onClick={() => unstage(file)}
              className="affordance absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65"
            >
              <X className="size-3.5" />
            </button>
            <p className="mt-1 truncate text-caption text-ink-tertiary">{file.name}</p>
          </li>
        );
      })}
    </ul>
  );
}

const WORDS: Partial<Record<Upload["state"], string>> = {
  waiting: "Waiting",
  hashing: "Checking",
  hashed: "Checking",
  queued: "Queued",
  retrying: "Retrying",
  processing: "Processing",
};

function Sending({ uploads }: { uploads: Upload[] }) {
  return (
    <ul className={TILES}>
      {uploads.map((upload) => {
        const { state } = upload;
        const problem = state === "failed" || state === "rejected";
        const settled = state === "ready" || state === "duplicate";
        return (
          <li key={upload.key} className="relative">
            <span className="relative block overflow-hidden rounded-[8px]">
              <Preview file={fileOf(upload.key)} className={cn("aspect-square transition-opacity duration-200", !settled && "opacity-55")} />
              {/* How far along, as a bar across the bottom of its own picture. */}
              {state === "uploading" && (
                <span className="absolute inset-x-0 bottom-0 h-1 bg-black/25">
                  <span className="block h-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${upload.progress * 100}%` }} />
                </span>
              )}
              {(WORDS[state] !== undefined || state === "uploading") && (
                <span className="absolute inset-x-0 bottom-1.5 text-center text-caption font-medium text-white tabular-nums [text-shadow:0_1px_2px_rgb(0_0_0/0.6)]">
                  {state === "uploading" ? `${Math.round(upload.progress * 100)}%` : WORDS[state]}
                </span>
              )}
              {settled && (
                <span
                  className={cn(
                    "absolute top-1.5 right-1.5 flex size-6 animate-scale-in items-center justify-center rounded-full shadow-sm",
                    state === "ready" ? "bg-tag-green-ink text-white" : "bg-surface-overlay text-ink-secondary",
                  )}
                >
                  {state === "ready" ? <Check className="size-3.5" /> : <CopyCheck className="size-3.5" />}
                </span>
              )}
              {problem && (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-surface/80 px-2 text-center text-caption text-danger">
                  <CircleAlert className="size-4" />
                  {upload.message}
                  {state === "failed" && (
                    <Button size="sm" onClick={() => retry(upload.key)}>
                      <RotateCw />
                      Retry
                    </Button>
                  )}
                </span>
              )}
            </span>
            <p className="mt-1 truncate text-caption text-ink-tertiary">{state === "duplicate" ? "Already in the library" : upload.name}</p>
          </li>
        );
      })}
    </ul>
  );
}

function Done({ uploads }: { uploads: Upload[] }) {
  const count = (...states: Upload["state"][]) => uploads.filter((u) => states.includes(u.state)).length;
  const added = count("ready");
  const there = count("duplicate");
  const problems = uploads.filter((u) => u.state === "failed" || u.state === "rejected");
  return (
    <div className="flex h-full flex-col items-center justify-center py-6 text-center">
      <span className={cn("flex size-14 animate-scale-in items-center justify-center rounded-full", added > 0 ? "bg-tag-green-bg text-tag-green-ink" : "bg-tint-active text-ink-secondary")}>
        {added > 0 ? <Check className="size-7" /> : <CopyCheck className="size-6" />}
      </span>
      <p className="mt-5 text-h2 text-ink">{added > 0 ? `${photosWord(added)} added` : there > 0 ? "Nothing new" : "Nothing was added"}</p>
      <p className="mt-1 text-sm text-ink-secondary">
        {there > 0 && `${there === 1 ? "1 was" : `${there} were`} already in the library. `}
        {problems.length > 0 && `${problems.length} could not be uploaded.`}
        {there === 0 && problems.length === 0 && "They are in the library, in their places."}
      </p>
      {problems.length > 0 && (
        <ul className="mt-5 w-full max-w-md text-left">
          {problems.map((upload) => (
            <li key={upload.key} className="flex items-center gap-2 py-1 text-sm">
              <CircleAlert className="size-4 shrink-0 text-danger" />
              <span className="min-w-0 flex-1 truncate text-ink">{upload.name}</span>
              <span className="shrink-0 text-ink-tertiary">{upload.message}</span>
              {upload.state === "failed" && (
                <Button size="icon-sm" variant="ghost" aria-label={`Retry ${upload.name}`} onClick={() => retry(upload.key)}>
                  <RotateCw />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Uploading, as four steps in one dialog: choose the files, look them over,
   watch them go, see what happened. Closing it part-way loses nothing: what
   was chosen stays chosen, and an upload in flight carries on with the tray
   in the corner reporting it. */
export function UploadDialog() {
  const { open, staged } = useUploadDialog();
  const uploads = useUploads();
  const navigate = useNavigate();
  const busy = uploads.some((u) => isActive(u.state) || u.state === "processing");

  // Where the dialog is follows from what there is: files chosen and not
  // sent are reviewed, files in flight are watched, files landed are summed
  // up. Only "busy" needs a moment's delay, so the last tick can be seen.
  const natural: Step = staged.length > 0 ? 1 : busy ? 2 : uploads.length > 0 ? 3 : 0;
  const [step, setStep] = useState<Step>(natural);
  useEffect(() => {
    if (natural === step) return;
    const timer = setTimeout(() => setStep(natural), natural === 3 && step === 2 ? 700 : 0);
    return () => clearTimeout(timer);
  }, [natural, step]);

  // Which way the last change went, so the new step arrives from that side.
  const last = useRef(step);
  const from = step >= last.current ? 1 : -1;
  useEffect(() => {
    last.current = step;
  }, [step]);

  const acceptable = staged.filter((file) => refusal(file) === undefined);
  const skipped = staged.length - acceptable.length;
  const send = () => {
    addFiles(acceptable);
    clearStaged();
  };

  const wanted = uploads.filter((u) => u.state !== "rejected");
  const total = wanted.reduce((sum, u) => sum + u.size, 0);
  const sent = wanted.reduce((sum, u) => sum + u.size * (isActive(u.state) ? u.progress : 1), 0);
  const finished = uploads.filter((u) => !isActive(u.state) && u.state !== "processing").length;

  let heading: ReactNode;
  let footer: ReactNode;
  if (step === 0) {
    heading = "Add photos";
    footer = <Button onClick={closeUpload}>Cancel</Button>;
  } else if (step === 1) {
    heading = `${photosWord(acceptable.length)}, ${megabytes(acceptable.reduce((sum, f) => sum + f.size, 0))}`;
    footer = (
      <>
        <Button variant="ghost" onClick={() => pickPhotos(stage)} className="mr-auto">
          <ImagePlus />
          Add more
        </Button>
        <Button onClick={clearStaged}>Start over</Button>
        <Button variant="primary" disabled={acceptable.length === 0} onClick={send}>
          Upload {photosWord(acceptable.length)}
        </Button>
      </>
    );
  } else if (step === 2) {
    heading = `Uploading ${Math.min(finished + 1, uploads.length)} of ${uploads.length}`;
    footer = (
      <>
        <span className="mr-auto text-sm text-ink-tertiary">It carries on if this is closed.</span>
        <Button onClick={closeUpload}>Hide</Button>
      </>
    );
  } else {
    heading = "Finished";
    footer = (
      <>
        <Button
          className="mr-auto"
          onClick={() => {
            clearSettled();
          }}
        >
          <ImagePlus />
          Upload more
        </Button>
        <Button
          variant="primary"
          onClick={() => {
            clearSettled();
            closeUpload();
            void navigate({ to: "/library" });
          }}
        >
          See the library
        </Button>
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeUpload()}>
      <DialogContent className="flex h-[min(46rem,90dvh)] max-w-4xl flex-col overflow-hidden" aria-describedby={undefined}>
        <header className="shrink-0 px-6 pt-5 pr-14">
          <Stepper step={step} />
          <DialogTitle className="mt-4 text-h2">{heading}</DialogTitle>
          <DialogDescription className={cn("min-h-5", step === 1 && skipped > 0 && "text-danger")}>
            {step === 1 && (skipped > 0 ? `${skipped} cannot be uploaded and will be skipped.` : "Leave out any you do not want, then send them.")}
          </DialogDescription>
          {/* By bytes, so one large file does not count the same as one small one. */}
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={total === 0 ? 0 : Math.round((sent / total) * 100)}
            className={cn("mt-2 h-1 overflow-hidden rounded-full bg-tint-active transition-opacity duration-200", step === 2 ? "opacity-100" : "opacity-0")}
          >
            <div className="h-full rounded-full bg-accent transition-[width] duration-150 ease-out-notion" style={{ width: `${total === 0 ? 0 : (sent / total) * 100}%` }} />
          </div>
        </header>

        <div key={step} className="min-h-0 flex-1 animate-step-in overflow-y-auto px-6 py-4" style={{ "--from": from } as CSSProperties}>
          {step === 0 && <Choose />}
          {step === 1 && <Review staged={staged} />}
          {step === 2 && <Sending uploads={uploads} />}
          {step === 3 && <Done uploads={uploads} />}
        </div>

        <footer className="flex shrink-0 items-center gap-2 px-6 py-4 shadow-[inset_0_1px_0_var(--hairline)]">{footer}</footer>
      </DialogContent>
    </Dialog>
  );
}
