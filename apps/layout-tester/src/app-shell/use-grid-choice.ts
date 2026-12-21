// Whether the editor draws its grid: remembered in local storage, toggled by Cmd/Ctrl+Shift+G.
import { useEffect, useState } from "preact/hooks";

const KEY = "layout-tester.grid";

/** The stored choice; anything but "hidden", or a storage that throws, means shown. */
function readShown(): boolean {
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

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest('[contenteditable]:not([contenteditable="false"])') !==
      null ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

function isGridShortcut(event: KeyboardEvent): boolean {
  const isCommand = event.metaKey || event.ctrlKey;
  return (
    isCommand &&
    event.shiftKey &&
    event.key.toLowerCase() === "g" &&
    !event.repeat &&
    !isTextField(event.target)
  );
}

export interface GridChoice {
  shown: boolean;
  toggle: () => void;
}

export function useGridChoice(): GridChoice {
  const [shown, setShown] = useState(readShown);
  const toggle = () => {
    setShown((was) => {
      writeShown(!was);
      return !was;
    });
  };
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (!isGridShortcut(event)) return;
      event.preventDefault();
      toggle();
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
    };
  }, []);
  return { shown, toggle };
}
