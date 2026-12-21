// `mount(element, options)` (FR-8): the editor for pages that don't use Preact themselves. The handle is the
// controller (ADR-1009) plus `destroy()`.
import { createElement, render } from "preact";
import {
  createEditor,
  type Editor as EditorHandle,
  type EditorOptions,
} from "./controller/create-editor.ts";
import { Editor } from "./editor.tsx";

export interface MountedEditor extends EditorHandle {
  /** Removes the editor from the element, and every listener it added to the page; the element is left empty. */
  destroy: () => void;
}

/** Shows an editor inside `element`, which it fills; whatever the element held before is replaced. */
export function mount(
  element: Element,
  options: EditorOptions = {},
): MountedEditor {
  const editor = createEditor(options);
  render(createElement(Editor, { editor }), element);
  return {
    ...editor,
    destroy: () => {
      render(null, element);
      element.replaceChildren();
    },
  };
}
