// The command and the options of Layout Nodes in the controller, with a stub layouter (spec 0007, AC-5, AC-13 to
// AC-15).
import { expect, test } from "vitest";
import {
  createEditor,
  fitView,
  moveShapes,
  type Diagram,
  type EditorOptions,
  type NodeGraph,
  type NodeLayouter,
  type PlacedGraph,
} from "../src/index.ts";
import { edge, shape, slanted } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [0, 0, 40, 40])],
  edges: [
    edge("e", "a", "b", [
      [0, 0],
      [1, 1],
    ]),
  ],
};
const PANE = { w: 400, h: 300 };

/** b far below a. */
const PLACED: PlacedGraph = {
  nodes: new Map([
    ["a", { x: 0, y: 0, w: 40, h: 40 }],
    ["b", { x: 0, y: 1000, w: 40, h: 40 }],
  ]),
  ports: new Map(),
  edges: new Map([
    [
      "e",
      {
        points: [
          [20, 40],
          [20, 1000],
        ],
      },
    ],
  ]),
};

function opened(nodeLayouter?: NodeLayouter, more: EditorOptions = {}) {
  const editor = createEditor({
    diagram: DIAGRAM,
    ...(nodeLayouter ? { nodeLayouter } : {}),
    ...more,
  });
  editor.setPane(PANE);
  const commands: unknown[] = [];
  const errors: unknown[] = [];
  editor.on("command", (event) => commands.push(event));
  editor.on("error", (event) => errors.push(event));
  return { editor, commands, errors };
}

/** A layouter that answers when it is told to, and keeps the graphs it got. */
function held() {
  const graphs: NodeGraph[] = [];
  const answers: ((placed: PlacedGraph) => void)[] = [];
  const layouter: NodeLayouter = (graph) => {
    graphs.push(graph);
    return new Promise((resolve) => answers.push(resolve));
  };
  return { graphs, layouter, answer: () => answers.shift()?.(PLACED) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const places = (diagram: Diagram | undefined) =>
  diagram?.shapes.map(({ y }) => y);

test("the layout is one undo step, and the diagram is fitted", async () => {
  const { editor, commands } = opened(() => Promise.resolve(PLACED));
  editor.setViewport({ tx: 7, ty: 7, scale: 3 });
  editor.run("select-all");
  expect(editor.run("layout-nodes")).toBe(true);
  await settle();
  const laidOut = editor.diagram();
  expect(places(laidOut)).toEqual([0, 1000]);
  expect(commands.at(-1)).toEqual({ id: "layout-nodes", ok: true });
  expect(editor.state().viewport).toEqual(fitView(laidOut ?? DIAGRAM, PANE));
  editor.run("undo");
  expect(editor.diagram()).toBe(DIAGRAM);
  expect(editor.state().session.canUndo).toBe(false);
});

test("a layouter that fails is an error, the diagram stays, and the next try works", async () => {
  let fails = true;
  const { editor, commands, errors } = opened(() =>
    fails ? Promise.reject(new Error("no luck")) : Promise.resolve(PLACED),
  );
  editor.run("layout-nodes");
  await settle();
  expect(editor.diagram()).toBe(DIAGRAM);
  expect(commands).toEqual([]);
  expect(errors).toEqual([{ id: "layout-nodes", error: new Error("no luck") }]);
  fails = false;
  editor.run("layout-nodes");
  await settle();
  expect(places(editor.diagram())).toEqual([0, 1000]);
});

test("the result is dropped if the diagram was edited in the meantime", async () => {
  const { layouter, answer } = held();
  const { editor, commands } = opened(layouter);
  editor.run("layout-nodes");
  const edited = { ...DIAGRAM, edges: [] };
  editor.session.edit(() => edited);
  answer();
  await settle();
  expect(editor.diagram()).toBe(edited);
  expect(commands).toEqual([{ id: "layout-nodes", ok: false }]);
});

test("the result is dropped if another diagram was opened in the meantime", async () => {
  const { layouter, answer } = held();
  const { editor } = opened(layouter);
  editor.run("layout-nodes");
  const other = { shapes: [shape("z", [0, 0, 10, 10])], edges: [] };
  editor.open(other);
  answer();
  await settle();
  expect(editor.diagram()).toBe(other);
});

test("a second press while a layout runs does nothing", async () => {
  const { layouter, graphs, answer } = held();
  const { editor, commands } = opened(layouter);
  editor.run("layout-nodes");
  editor.run("layout-nodes");
  expect(graphs).toHaveLength(1);
  expect(commands).toEqual([{ id: "layout-nodes", ok: false }]);
  answer();
  await settle();
  expect(places(editor.diagram())).toEqual([0, 1000]);
});

test.each([
  [1800, 1000, "right"],
  [1600, 1000, "down"],
  [1700, 1000, "down"],
])("automatic in a pane of %i × %i is %s", (w, h, direction) => {
  const { layouter, graphs } = held();
  const { editor } = opened(layouter);
  editor.setPane({ w, h });
  editor.run("layout-nodes");
  expect(graphs[0]?.direction).toBe(direction);
});

test("choosing an option only sets it; the next layout uses it", async () => {
  const { layouter, graphs, answer } = held();
  const { editor } = opened(layouter);
  editor.run("layout-nodes-direction", "up");
  editor.run("layout-nodes-edges", "sharp");
  expect(graphs).toEqual([]);
  expect(editor.diagram()).toBe(DIAGRAM);
  editor.run("layout-nodes");
  expect(graphs[0]?.direction).toBe("up");
  answer();
  await settle();
  expect(editor.diagram()?.edges[0]?.look.bendRadius).toBeUndefined();
});

test("a choice that doesn't exist is an error and changes nothing", () => {
  const { editor, errors } = opened(() => Promise.resolve(PLACED));
  const before = editor.state().items;
  editor.run("layout-nodes-direction", "sideways");
  expect(errors).toHaveLength(1);
  expect(editor.state().items).toBe(before);
});

test("it can't run without shapes", () => {
  const { editor } = opened(() => Promise.resolve(PLACED), {
    diagram: { shapes: [], edges: [] },
  });
  expect(editor.run("layout-nodes")).toBe(false);
});

test("without a layouter none of the ids exists, and a host may use them", () => {
  const ran: string[] = [];
  const { editor } = opened(undefined, {
    items: [
      {
        id: "layout-nodes",
        kind: "button",
        label: "Mine",
        action: () => ran.push("mine"),
      },
    ],
  });
  expect(editor.run("layout-nodes-direction", "up")).toBe(false);
  expect(editor.run("layout-nodes")).toBe(true);
  expect(ran).toEqual(["mine"]);
  expect(() => {
    editor.setOptions({ nodeLayouter: () => Promise.resolve(PLACED) });
  }).toThrow('"layout-nodes" is used twice');
});

type Editor = ReturnType<typeof createEditor>;

const checked = (editor: Editor) => editor.state().algorithm;

/** Moves b as a drag on the canvas does. */
const dragB = (editor: Editor) => {
  const { routing } = editor.state();
  const move = { ids: ["b"], dx: 200, dy: -300 };
  editor.session.edit((present) => moveShapes(present, move, routing));
};

test("Orthogonal is chosen afterwards and keeps the edges right-angled (spec 0008, AC-11)", async () => {
  const { editor } = opened(() => Promise.resolve(PLACED));
  expect(checked(editor)).toBe("center-to-center");
  editor.run("layout-nodes");
  await settle();
  expect(checked(editor)).toBe("orthogonal");
  expect(editor.diagram()?.edges[0]?.points).toEqual([
    [20, 40],
    [20, 1000],
  ]);
  dragB(editor);
  const moved = editor.diagram() ?? DIAGRAM;
  expect(slanted(moved)).toEqual([]);
  expect(moved.edges[0]?.points.length).toBeGreaterThan(2);
  expect(moved.edges[0]?.look.bendRadius).toBe(8);
});

test("Orthogonal has sharp bends if Layout Nodes has (spec 0008, AC-8)", async () => {
  const { editor } = opened(() => Promise.resolve(PLACED));
  editor.run("layout-nodes-edges", "sharp");
  editor.run("layout-nodes");
  await settle();
  dragB(editor);
  expect(editor.diagram()?.edges[0]?.look.bendRadius).toBeUndefined();
  editor.run("layout-nodes-edges", "rounded");
  editor.run("layout", "orthogonal");
  expect(editor.diagram()?.edges[0]?.look.bendRadius).toBe(8);
});

test("a failed or dropped layout leaves the chosen algorithm (spec 0008, AC-11)", async () => {
  const failing = opened(() => Promise.reject(new Error("no luck")));
  failing.editor.run("layout-nodes");
  await settle();
  expect(checked(failing.editor)).toBe("center-to-center");
  const { layouter, answer } = held();
  const { editor } = opened(layouter);
  editor.run("layout-nodes");
  editor.session.edit(() => ({ ...DIAGRAM, edges: [] }));
  answer();
  await settle();
  expect(checked(editor)).toBe("center-to-center");
});
