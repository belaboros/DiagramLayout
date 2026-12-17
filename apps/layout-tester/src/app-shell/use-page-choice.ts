import { useRef, useState } from "preact/hooks";
import type { ChoosePage } from "./open-file.ts";

/** A question to the user that is open now. */
export interface Choice {
  names: readonly string[];
  /** With the index of the page, or undefined for none. */
  choose: (index: number | undefined) => void;
}

export function usePageChoice() {
  const [choice, setChoice] = useState<Choice>();
  const open = useRef<Choice | undefined>(undefined);
  const show = (next: Choice | undefined) => {
    open.current = next;
    setChoice(next);
  };
  const ask: ChoosePage = (names) =>
    new Promise((resolve) => {
      const choose = (index: number | undefined) => {
        show(undefined);
        resolve(index);
      };
      show({ names, choose });
    });
  return {
    choice,
    ask,
    /** Answers an open question with "none". */
    cancel: () => {
      open.current?.choose(undefined);
    },
  };
}
