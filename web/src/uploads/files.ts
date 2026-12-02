/** The system dialog for files, or for a whole folder. Built on demand: nothing in the page needs to own an <input>. */
export function pickFiles(onPicked: (files: File[]) => void, folder = false): void {
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = true;
  if (folder) input.webkitdirectory = true;
  else input.accept = "image/jpeg";
  input.onchange = () => {
    const files = [...(input.files ?? [])];
    // A folder brings everything in it; only the photos are wanted.
    onPicked(sorted(folder ? files.filter((file) => file.type === "image/jpeg") : files));
  };
  input.click();
}

const sorted = (files: File[]): File[] => files.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

const fileOf = (entry: FileSystemFileEntry): Promise<File> => new Promise((resolve, reject) => entry.file(resolve, reject));

async function childrenOf(directory: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = directory.createReader();
  const all: FileSystemEntry[] = [];
  // readEntries hands back a page at a time and signals the end with an empty one.
  for (;;) {
    const page = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
    if (page.length === 0) return all;
    all.push(...page);
  }
}

async function walk(entry: FileSystemEntry, into: File[]): Promise<void> {
  if (entry.isFile) {
    const file = await fileOf(entry as FileSystemFileEntry);
    // Inside a folder, anything that is not a photo is clutter — a .DS_Store,
    // the raw beside the JPEG — and is skipped without comment.
    if (file.type === "image/jpeg") into.push(file);
  } else if (entry.isDirectory) {
    for (const child of await childrenOf(entry as FileSystemDirectoryEntry)) await walk(child, into);
  }
}

/** Everything in a drop: loose files as they are, folders walked to their leaves. */
export async function filesFromDrop(data: DataTransfer): Promise<File[]> {
  // The entries must be taken synchronously; the list is emptied once the event returns.
  const dropped = [...data.items].map((item) => ({ entry: item.webkitGetAsEntry(), file: item.getAsFile() }));
  const files: File[] = [];
  for (const { entry, file } of dropped) {
    if (entry?.isDirectory) await walk(entry, files);
    // A file dropped by name is kept even if it is the wrong type, so the
    // review step can say why it will be skipped.
    else if (file !== null) files.push(file);
  }
  return sorted(files);
}
