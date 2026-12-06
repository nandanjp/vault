import { useEffect, useState } from "react";
import { RoughBox } from "@kujoforall/paper-ui/sketch";
import { carriesFiles, filesFromDrop } from "@kujoforall/paper-ui/lib/files";
import { isPhoto } from "./upload-files.ts";
import { openUpload } from "./modal-store.ts";


/* The whole window is the drop target. While files are over it, a sheet says
   so; it is hand-drawn because there are no photographs under it to compete
   with (ADR-0013). */
export function DropZone() {
  const [over, setOver] = useState(false);

  useEffect(() => {
    // dragenter and dragleave fire for every element crossed, so depth is
    // what says whether the pointer is still inside the window.
    let depth = 0;
    const enter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth += 1;
      setOver(true);
    };
    const leave = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    // Without this the browser navigates to the dropped file.
    const hover = (event: DragEvent) => {
      if (carriesFiles(event)) event.preventDefault();
    };
    // Any drop ends the drag, here or on a drop area of its own (the upload
    // dialog's), which stops the event before it reaches the window; heard on
    // the way down, so the sheet never stays up after a drop.
    const ended = () => {
      depth = 0;
      setOver(false);
    };
    const drop = (event: DragEvent) => {
      if (!carriesFiles(event) || event.dataTransfer === null) return;
      event.preventDefault();
      // Into the dialog, at its review step: nothing is sent until it is looked over.
      void filesFromDrop(event.dataTransfer, { keepInFolder: isPhoto }).then(openUpload);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", hover);
    window.addEventListener("drop", drop);
    window.addEventListener("drop", ended, { capture: true });
    return () => {
      window.removeEventListener("drop", ended, { capture: true });
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", hover);
      window.removeEventListener("drop", drop);
    };
  }, []);

  if (!over) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-(--z-overlay) flex animate-fade-in items-center justify-center bg-surface/85 p-8 backdrop-blur-sm">
      <RoughBox pen={{ seed: 71, stroke: "var(--accent)", dashed: true, strokeWidth: 1.8 }} className="h-full w-full">
        <div className="flex h-[calc(100dvh-4rem)] flex-col items-center justify-center text-center">
          <p className="font-hand text-4xl text-accent-text">Drop to upload</p>
          <p className="mt-2 text-sm text-ink-secondary">You will see them before anything is sent.</p>
        </div>
      </RoughBox>
    </div>
  );
}
