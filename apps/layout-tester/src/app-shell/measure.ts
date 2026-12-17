// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/browser.ts at 9c1f0ad (Apache 2.0).
import type { TextMeasurer } from "../ontology-import/index.ts";

/** Width of a character as a part of the font size, where there is no canvas. */
const CHARACTER_WIDTH = 0.6;

/** Measures texts as the browser draws them, also if it has to replace the font. */
export function createMeasurer(): TextMeasurer {
  const canvas = document.createElement("canvas").getContext("2d");
  return (text, { family, size, bold = false, italic = false }) => {
    if (!canvas) return text.length * size * CHARACTER_WIDTH;
    const style = `${italic ? "italic " : ""}${bold ? "bold " : ""}`;
    canvas.font = `${style}${String(size)}px ${family}`;
    return canvas.measureText(text).width;
  };
}
