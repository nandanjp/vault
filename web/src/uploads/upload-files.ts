import { pickFiles } from "@kujoforall/paper-ui/lib/files";

/* What vault takes: JPEGs. Chosen on their own, anything else is still staged, so
   the upload dialog can say why it is refused; inside a folder (chosen or dropped),
   anything else is clutter, a .DS_Store or the raw beside the JPEG, skipped without
   comment. The walking and sorting are the kit's (lib/files). */
export const isPhoto = (file: File): boolean => file.type === "image/jpeg";

/** The system dialog for photos, or for a whole folder of them. */
export const pickPhotos = (onPicked: (files: File[]) => void, folder = false): void =>
  pickFiles(onPicked, folder ? { folder: true, keepInFolder: isPhoto } : { accept: "image/jpeg" });
