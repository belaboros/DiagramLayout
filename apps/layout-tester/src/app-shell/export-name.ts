// The name of the SVG export (spec 0006, FR-11): the opened file without its last extension, plus the page if one
// was chosen. With no file opened (the sample, a pasted text) it is `diagram.svg`.

const FALLBACK = "diagram";

/** Characters a file name cannot hold. */
const UNSAFE = '/\\:*?"<>|';

/** Whether a file name cannot hold `char`: one of `UNSAFE` or a control character. */
function isUnsafe(char: string): boolean {
  const code = char.charCodeAt(0);
  return UNSAFE.includes(char) || code < 0x20 || code === 0x7f;
}

const safe = (name: string) =>
  Array.from(name, (char) => (isUnsafe(char) ? "-" : char)).join("");

/** The last segment of a path, without its last extension. */
function baseName(path: string): string {
  const segment = path.split(/[/\\]/).pop() ?? "";
  const dot = segment.lastIndexOf(".");
  return dot === -1 ? segment : segment.slice(0, dot);
}

/** The file name of the export, for the file at `path` and the chosen `page`. */
export function exportName(
  path: string | undefined,
  page: string | undefined,
): string {
  if (path === undefined) return `${FALLBACK}.svg`;
  const base = baseName(path) || FALLBACK;
  const name = page === undefined ? base : `${base}-${page}`;
  return `${safe(name)}.svg`;
}
