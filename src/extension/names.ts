// Working out a file's name from what the page and its links say.

/** The model's name from a page title such as "Low-poly Fox | MakerWorld". */
export function modelNameFromTitle(title: string): string {
  // Only a separator with spaces around it ends the name; hyphens inside a name belong to it.
  const name = title.replace(/\s+[-–—|]\s+MakerWorld\b.*$/i, '').trim();
  return name || 'makerworld-model';
}

/** The last part of a link's path, decoded; a malformed escape is kept as it is. */
export function fileNameFromPath(pathname: string): string {
  const last = pathname.split('/').pop() ?? '';
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
