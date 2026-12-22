// Saves text as a file in the browser (spec 0006, FR-7).
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/export.ts (`downloadSvg`, Apache 2.0).

/** How long the Blob URL stays alive after the click, for the browser to start the download. */
const REVOKE_AFTER_MS = 1000;

/** Downloads the text through a Blob URL and a hidden link; the browser decides where. Does nothing without a page. */
export function download(text: string, fileName: string, type: string): void {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_AFTER_MS);
}
