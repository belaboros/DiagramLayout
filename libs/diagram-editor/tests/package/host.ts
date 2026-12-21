// The blank host of the release check (AC-1): a Preact host with `<Editor>` and a page that only calls `mount`.
// Both import only the packed packages. After each change they push the new x of shape "a" to `window.changes`.

const DIAGRAM = `import type { Diagram, DiagramShape } from "@diagram-layout/diagram-editor";

declare global {
  interface Window {
    changes: number[];
  }
}

const shape = (id: string, x: number, y: number): DiagramShape => ({
  id,
  role: "shape",
  x,
  y,
  w: 120,
  h: 60,
  outline: { kind: "rect", radius: 6 },
  look: { fill: "#eef0f3", stroke: "#8a94a3", strokeWidth: 1.5 },
  lines: [{ text: "Shape " + id, font: { family: "sans-serif", size: 13 }, color: "#1b2330" }],
  textAt: "middle",
});

export const diagram: Diagram = {
  shapes: [shape("a", 40, 40), shape("b", 400, 40)],
  edges: [
    {
      id: "a-b",
      source: "a",
      target: "b",
      points: [
        [160, 70],
        [400, 70],
      ],
      look: { stroke: "#5b6575", strokeWidth: 1.5, start: "none", end: "triangle" },
    },
  ],
};

window.changes = [];

export function record(next: Diagram): void {
  const a = next.shapes.find((s) => s.id === "a");
  if (a) window.changes.push(a.x);
}
`;

const PREACT_HOST = `import { render } from "preact";
import { Editor, createEditor } from "@diagram-layout/diagram-editor";
import { diagram, record } from "./diagram.js";

const editor = createEditor({ diagram });
editor.on("change", ({ diagram: next }) => {
  record(next);
});
const app = document.getElementById("app");
if (app) render(<Editor editor={editor} />, app);
`;

const MOUNT_HOST = `import { mount } from "@diagram-layout/diagram-editor";
import { diagram, record } from "./diagram.js";

const app = document.getElementById("app");
if (app) {
  const editor = mount(app, { diagram });
  editor.on("change", ({ diagram: next }) => {
    record(next);
  });
}
`;

/** The host's TypeScript files, by name. */
export const HOST_FILES: Record<string, string> = {
  "diagram.ts": DIAGRAM,
  "app.tsx": PREACT_HOST,
  "page.ts": MOUNT_HOST,
};

/** The compiled scripts that each make one page. */
export const PAGES = ["app.js", "page.js"];
