import { useLayoutEffect, useRef } from "preact/hooks";

/** Cmd/Ctrl+V anywhere on the page (FR-14): gives the text on the clipboard, "" if it holds none. */
export function usePaste(onPaste: (text: string) => void) {
  const latest = useRef(onPaste);
  latest.current = onPaste;
  // Not useEffect, which runs only after the first paint: a paste before that would be lost.
  useLayoutEffect(() => {
    const paste = (event: ClipboardEvent) => {
      event.preventDefault();
      const read = (type: string) => event.clipboardData?.getData(type) ?? "";
      latest.current(read("text/plain") || read("text/html"));
    };
    // Safari only pastes outside of a text field if the page asks for it.
    const allowPaste = (event: Event) => {
      event.preventDefault();
    };
    document.addEventListener("beforepaste", allowPaste);
    document.addEventListener("paste", paste);
    return () => {
      document.removeEventListener("beforepaste", allowPaste);
      document.removeEventListener("paste", paste);
    };
  }, []);
}
