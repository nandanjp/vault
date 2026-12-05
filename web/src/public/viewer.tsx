import { ImageViewer } from "@kujoforall/paper-ui";
import { useEffect } from "react";
import { setActivePhoto } from "@/photos/active.ts";
import { monthCaption, type PublicPhoto } from "./api.ts";

/* One public photograph, large, on the page's own surface: the kit's ImageViewer,
   a visitor's version of the owner's lightbox. The picture, the month, and a way
   to the next one; no details, no actions. A photograph taken off the wall while
   it was open says so. */
export function PublicViewer({
  id,
  photos,
  onShow,
  onClose,
}: {
  id: string;
  photos: PublicPhoto[];
  onShow: (id: string) => void;
  onClose: () => void;
}) {
  const photo = photos.find((p) => p.id === id);

  // Closing shrinks the photograph back into whichever print it is now on.
  useEffect(() => setActivePhoto(id), [id]);

  return (
    <ImageViewer
      items={photos.map((p) => ({
        id: p.id,
        src: `/media/${p.id}/display`,
        placeholder: `/media/${p.id}/thumb`,
        alt: `Photograph${monthCaption(p) ? ` from ${monthCaption(p)}` : ""}`,
        aspect: p.width / p.height,
      }))}
      id={id}
      onShow={onShow}
      onClose={onClose}
      title={`Photograph${photo ? `, ${monthCaption(photo)}` : ""}`}
      // Opening grows the photograph out of its print, and closing shrinks it back.
      transitionName="shared"
      toolbar={photo !== undefined && <span className="px-2 text-sm text-ink-secondary">{monthCaption(photo)}</span>}
      overlay={photo === undefined && <p className="text-sm text-ink-secondary">This photograph is not on the wall any more.</p>}
    />
  );
}
