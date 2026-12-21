// Whether the editor draws its grid, remembered in local storage. The editor itself toggles it (Grid button and
// Cmd/Ctrl+Shift+G); the tester only reads the stored choice at the start and stores each change.
import type { EditorHandle } from "@diagram-layout/diagram-editor";

const KEY = "layout-tester.grid";

/** The stored choice; anything but "hidden", or a storage that throws, means shown. */
export function readGridShown(): boolean {
  try {
    return localStorage.getItem(KEY) !== "hidden";
  } catch {
    return true;
  }
}

/** Stores the choice; a storage that refuses is ignored, the page still toggles. */
function writeShown(shown: boolean) {
  try {
    localStorage.setItem(KEY, shown ? "shown" : "hidden");
  } catch {
    // Storage unavailable (private mode, disabled): the choice lasts for this page only.
  }
}

/** Stores every change of the editor's grid; gives the function that stops it. */
export function rememberGrid(editor: EditorHandle): () => void {
  let shown = editor.state().grid;
  return editor.on("view", ({ grid }) => {
    if (grid === shown) return;
    shown = grid;
    writeShown(grid);
  });
}
