// The messages of "Copy for Draw.io" (FR-27) and Layout Edges: the editor tells what its built-ins did as `command`
// and `error` events (spec 0003); the tester shows them as before.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/copy.ts at 9c1f0ad (Apache 2.0).
import type { CopyDetail, EditorEvents } from "@diagram-layout/diagram-editor";
import { problem, reasonOf, type Message } from "./messages.tsx";

const EDGE_ALONE =
  "An edge can't be copied on its own. Select shapes, or nothing to copy the whole diagram";

const count = (number: number, word: string) =>
  `${String(number)} ${word}${number === 1 ? "" : "s"}`;

/** How many shapes and edges were copied, or why not. */
function copyMessage(detail: CopyDetail): Message {
  if ("refused" in detail)
    return problem(
      detail.refused === "empty"
        ? "Nothing was copied: the diagram is empty"
        : EDGE_ALONE,
    );
  const { shapes, edges } = detail;
  const text = `Copied ${count(shapes, "shape")} and ${count(edges, "edge")} for Draw.io`;
  return { kind: "info", text };
}

/** The messages after an item ran; undefined: the messages stay as they are. */
export function commandMessages({
  id,
  ok,
  detail,
}: EditorEvents["command"]): readonly Message[] | undefined {
  if (id === "layout" || (id === "layout-nodes" && ok)) return [];
  if (id === "copy" && detail) return [copyMessage(detail)];
  return undefined;
}

const FAILURES: Readonly<Record<string, string>> = {
  layout: "The layout failed",
  "layout-nodes": "The nodes can't be laid out",
  copy: "The diagram can't be copied",
};

/** The message when an item threw. */
export function errorMessage({ id, error }: EditorEvents["error"]): Message {
  const failure = FAILURES[id] ?? `${id} failed`;
  return problem(`${failure}: ${reasonOf(error)}`);
}
