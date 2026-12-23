// What a host with its own toolbar needs for Layout Nodes (spec 0009).
import elkjs from "elkjs/lib/elk.bundled.js";
import { expect, test } from "vitest";
import { elkLayouter } from "../src/elk/index.ts";
import {
  BEND_RADIUS,
  createEditor,
  DEFAULT_NODE_LAYOUT,
  layOutNodes,
  layoutDirection,
  NODE_LAYOUT_CHOICES,
  type Diagram,
} from "../src/index.ts";
import { edge, ROUTING, shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: ["a", "b", "c"].map((id) => shape(id, [0, 0, 80, 40])),
  edges: [
    edge("ab", "a", "b", [
      [0, 0],
      [1, 1],
    ]),
    edge("ac", "a", "c", [
      [0, 0],
      [1, 1],
    ]),
  ],
};
const measure = (text: string) => text.length * 7;

test("layOutNodes gives the same diagram as the item Layout Nodes (AC-1)", async () => {
  const editor = createEditor({
    diagram: DIAGRAM,
    nodeLayouter: elkLayouter({ measure }),
  });
  editor.setPane({ w: 100, h: 100 });
  const done = new Promise((resolve) => editor.on("command", resolve));
  editor.run("layout-nodes");
  await done;
  const own = await layOutNodes(DIAGRAM, {
    layouter: elkLayouter({ measure }),
    options: { ...DEFAULT_NODE_LAYOUT, direction: "down" },
    routing: ROUTING,
  });
  expect(own).toEqual(editor.diagram());
  expect(own.edges[0]?.look.bendRadius).toBe(BEND_RADIUS);
});

test("the direction Automatic is right only in a wide pane (AC-2)", () => {
  expect(layoutDirection("auto", { w: 1800, h: 1000 })).toBe("right");
  expect(layoutDirection("auto", { w: 1600, h: 1000 })).toBe("down");
  expect(layoutDirection("up", { w: 1800, h: 1000 })).toBe("up");
});

test("the choices are those of the item, with the default first (AC-3)", () => {
  for (const { key, choices } of NODE_LAYOUT_CHOICES)
    expect(choices[0]?.value).toBe(DEFAULT_NODE_LAYOUT[key]);
  expect(NODE_LAYOUT_CHOICES.map(({ label }) => label)).toEqual([
    "Direction",
    "Edges",
    "Frame content",
    "Grid content",
  ]);
});

test("elkLayouter uses the ELK it is given (AC-4)", async () => {
  const elk = new elkjs.default();
  const graphs: string[] = [];
  const layouter = elkLayouter({
    measure,
    elk: {
      layout: (graph) => {
        graphs.push(graph.id);
        return elk.layout(graph);
      },
    },
  });
  const placed = await layouter({
    nodes: [{ id: "a", size: { w: 10, h: 10 } }],
    edges: [],
    direction: "down",
  });
  expect(graphs).toHaveLength(1);
  expect(placed.nodes.get("a")).toMatchObject({ w: 10, h: 10 });
});
