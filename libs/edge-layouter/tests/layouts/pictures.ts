// Draws all test diagrams with their layouts on one page; changed ones show the approved layout beside the new
// one. Writes no expected layouts (ADR-1003). Run: npm run pictures -w libs/edge-layouter
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { changedEdges, layOutAll, type LaidOutDiagram } from "./compare.ts";
import { ARROWHEADS, drawDiagram, escape } from "./drawing.ts";
import { FOLDER } from "./store.ts";

const STYLE = `
body { font: 15px/1.5 system-ui, sans-serif; margin: 24px auto; max-width: 1500px; padding: 0 24px; color: #1f2933; background: #fff; }
section { border-top: 1px solid #cbd2d9; margin-top: 32px; }
.pictures { display: flex; flex-wrap: wrap; gap: 24px; }
figure { flex: 1 1 480px; margin: 0; }
figure svg { width: 100%; max-height: 80vh; }
.state { font-weight: 600; }
.shape > :first-child { fill: #e8f0f8; stroke: #52667a; }
.shape.around > :first-child { fill: #52667a; fill-opacity: .06; stroke-dasharray: 5 3; }
.shape text { font-size: 11px; text-anchor: middle; dominant-baseline: central; fill: #1f2933; }
.shape.around text { text-anchor: start; }
.edge { fill: none; stroke: #1f2933; stroke-width: 1.3; }
.edge.changed { stroke: #c81e1e; stroke-width: 2; }
marker.plain { fill: #1f2933; }
marker.changed { fill: #c81e1e; }
`;

/** The page as HTML: changed and new diagrams first. */
export function drawPictures(folder = FOLDER): string {
  const sections = layOutAll(folder).map((one) => {
    const changed = changedEdges(one);
    return { isOpen: changed.length > 0, html: drawSection(one, changed) };
  });
  const open = sections.filter(({ isOpen }) => isOpen);
  const same = sections.filter(({ isOpen }) => !isOpen);
  const summary = `${String(open.length)} of ${String(sections.length)} layouts are new or changed.`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Edge layouts</title><style>${STYLE}</style></head>
<body><h1>Edge layouts</h1><p>${summary}</p>${ARROWHEADS}
${[...open, ...same].map(({ html }) => html).join("\n")}
</body></html>
`;
}

function drawSection(one: LaidOutDiagram, changed: string[]): string {
  const { name, algorithm, title, input, routes, expected } = one;
  const draw = (caption: string, shown: typeof routes, marked: string[]) => {
    const label = `${name}, ${algorithm}: ${caption}`;
    const highlighted = new Set(marked);
    const picture = drawDiagram({ input, routes: shown, highlighted, label });
    return `<figure><figcaption>${caption}</figcaption>${picture}</figure>`;
  };
  const pictures =
    expected && changed.length > 0
      ? [draw("Approved", expected, changed), draw("New", routes, changed)]
      : [draw(algorithm, routes, [])];
  const id = escape(`${name}-${algorithm}`);
  return `<section id="${id}"><h2>${escape(name)}</h2>
<p>${escape(title)}. <span class="state">${stateOf(one, changed)}</span></p>
<div class="pictures">${pictures.join("")}</div></section>`;
}

function stateOf({ expected }: LaidOutDiagram, changed: string[]): string {
  if (!expected) return "New, not approved yet";
  if (changed.length === 0) return "As approved";
  return `${String(changed.length)} edges changed: ${escape(changed.join(", "))}`;
}

if (import.meta.main) {
  const file = join(FOLDER, "pictures.html");
  writeFileSync(file, drawPictures());
  console.log(`Open ${file}`);
}
