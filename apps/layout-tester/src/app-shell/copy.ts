// "Copy for Draw.io" (FR-27): the selected shapes with the edges between them, or the whole diagram.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/copy.ts at 9c1f0ad (Apache 2.0).
import { toDrawio, type SessionState } from "@diagram-layout/diagram-editor";
import { problem, reasonOf, type Message } from "./messages.tsx";

const EDGE_ALONE =
  "An edge can't be copied on its own. Select shapes, or nothing to copy the whole diagram";

const count = (number: number, word: string) =>
  `${String(number)} ${word}${number === 1 ? "" : "s"}`;

/** Copies, and tells how many shapes and edges, or why not. */
export async function copyForDrawio({
  diagram,
  selection,
}: SessionState): Promise<Message> {
  if (!diagram) return problem("Nothing was copied: there is no diagram");
  if (diagram.shapes.length === 0)
    return problem("Nothing was copied: the diagram is empty");
  if (selection?.kind === "edge") return problem(EDGE_ALONE);
  try {
    const ids = selection?.kind === "shapes" ? selection.ids : undefined;
    const { xml, shapes, edges } = toDrawio(diagram, ids);
    // Before anything is awaited: Safari only allows it as a part of the click.
    await navigator.clipboard.writeText(xml);
    const text = `Copied ${count(shapes, "shape")} and ${count(edges, "edge")} for Draw.io`;
    return { kind: "info", text };
  } catch (error) {
    return problem(`The diagram can't be copied: ${reasonOf(error)}`);
  }
}
