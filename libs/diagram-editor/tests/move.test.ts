import { describe, expect, it } from "vitest";
import {
  moveEnd,
  moveShapes,
  type Diagram,
  type DiagramEdge,
} from "../src/index.ts";
import {
  boxOf,
  edge,
  edgeOf,
  frame,
  grid,
  IMPROVED,
  ORTHOGONAL,
  pointsOf,
  ROUTING,
  shape,
  slanted,
} from "./support.ts";

const move = (diagram: Diagram, ids: string[], dx: number, dy: number) =>
  moveShapes(diagram, { ids, dx, dy }, ROUTING);

const shifted = (points: DiagramEdge["points"], dx: number, dy: number) =>
  points.map(([x, y]) => [x + dx, y + dy]);

describe("moving a shape (AC-21)", () => {
  const diagram: Diagram = {
    shapes: [
      shape("a", [0, 0, 40, 40]),
      shape("b", [200, 0, 40, 40]),
      shape("c", [0, 200, 40, 40]),
      shape("d", [200, 200, 40, 40]),
    ],
    edges: [
      edge("bent", "a", "b", [
        [40, 20],
        [100, 90],
        [200, 20],
      ]),
      edge(
        "placed",
        "a",
        "c",
        [
          [10, 40],
          [20, 200],
        ],
        {
          placed: { source: { side: "bottom", at: 0.25 } },
        },
      ),
      edge("plain", "d", "a", [
        [200, 200],
        [40, 40],
      ]),
      edge("other", "c", "d", [
        [40, 230],
        [90, 300],
        [200, 230],
      ]),
    ],
  };
  const after = move(diagram, ["a"], 0, 100);

  it("moves only that shape", () => {
    expect(boxOf(after, "a")).toEqual([0, 100, 40, 40]);
    for (const index of [1, 2, 3])
      expect(after.shapes[index]).toBe(diagram.shapes[index]);
  });

  it("removes bend points of its edges and draws them with the algorithm", () => {
    expect(pointsOf(after, "bent")).toEqual([
      [40, 110],
      [200, 30],
    ]);
    expect(pointsOf(after, "plain")).toEqual([
      [200, 210],
      [40, 130],
    ]);
  });

  it("keeps a placed end at its place on the shape", () => {
    expect(pointsOf(after, "placed")[0]).toEqual([10, 140]);
    expect(edgeOf(after, "placed").placed).toEqual(
      edgeOf(diagram, "placed").placed,
    );
  });

  it("changes no edge of other shapes", () => {
    expect(edgeOf(after, "other")).toBe(edgeOf(diagram, "other"));
  });

  it("moves an edge between two moved shapes along unchanged", () => {
    const both = move(diagram, ["a", "b"], 30, -20);
    expect(pointsOf(both, "bent")).toEqual(
      shifted(pointsOf(diagram, "bent"), 30, -20),
    );
  });

  it("returns the same object for no distance or no shape", () => {
    expect(move(diagram, ["a"], 0.2, -0.3)).toBe(diagram);
    expect(move(diagram, [], 5, 5)).toBe(diagram);
    expect(move(diagram, ["unknown"], 5, 5)).toBe(diagram);
  });
});

describe("moving a shape with center-to-center improved (spec 0002, AC-13)", () => {
  const right = { side: "right", at: 0.25 } as const;
  const left = { side: "left", at: 0.5 } as const;
  const start: DiagramEdge["points"] = [
    [100, 425],
    [400, 50],
  ];
  // After the move "c" lies between "a" and "b".
  const diagram: Diagram = {
    shapes: [
      shape("a", [0, 400, 100, 100]),
      shape("b", [400, 0, 100, 100]),
      shape("c", [230, 20, 40, 40]),
      shape("d", [230, 700, 40, 40]),
    ],
    edges: [
      edge("one", "a", "b", start, { placed: { source: right } }),
      edge("both", "a", "b", start, {
        placed: { source: right, target: left },
      }),
      edge("other", "c", "d", [
        [250, 60],
        [250, 700],
      ]),
    ],
  };
  const moveBy = (routing: typeof ROUTING) =>
    moveShapes(diagram, { ids: ["a"], dx: 0, dy: -400 }, routing);
  const after = moveBy(IMPROVED);
  /** The height of a straight edge above the middle of "c". */
  const heightAt250 = (points: DiagramEdge["points"]) => {
    const [[x1, y1] = [NaN, NaN], [x2, y2] = [NaN, NaN]] = points;
    return y1 + ((250 - x1) / (x2 - x1)) * (y2 - y1);
  };

  it("keeps the placed end and moves the free one past the shape in between", () => {
    const [from, to] = pointsOf(after, "one");
    expect(from).toEqual([100, 25]);
    expect(heightAt250(pointsOf(moveBy(ROUTING), "one"))).toBeGreaterThan(20);
    expect(heightAt250(pointsOf(after, "one"))).toBeLessThan(20);
    expect(to).not.toEqual(pointsOf(moveBy(ROUTING), "one")[1]);
    expect(edgeOf(after, "one").placed).toEqual({ source: right });
  });

  it("keeps two placed ends, and the edges of other shapes", () => {
    expect(pointsOf(after, "both")).toEqual([
      [100, 25],
      [400, 50],
    ]);
    expect(edgeOf(after, "other")).toBe(edgeOf(diagram, "other"));
  });
});

describe("moving a shape with orthogonal (spec 0008, AC-9)", () => {
  const quarter = { side: "bottom", at: 0.25 } as const;
  const diagram: Diagram = {
    shapes: [
      shape("a", [0, 0, 80, 40]),
      shape("b", [300, 0, 80, 40]),
      shape("c", [0, 200, 80, 40]),
      shape("d", [300, 200, 80, 40]),
    ],
    edges: [
      edge("free", "a", "d", [
        [80, 20],
        [340, 200],
      ]),
      edge(
        "placed",
        "a",
        "b",
        [
          [20, 40],
          [300, 20],
        ],
        { placed: { source: quarter } },
      ),
      edge("other", "c", "d", [
        [80, 210],
        [300, 230],
      ]),
    ],
  };

  it("keeps its edges right-angled and placed ends in place at every step", () => {
    for (let step = 1; step <= 40; step++) {
      const [dx, dy] = [step * 11, step * 7];
      const after = moveShapes(diagram, { ids: ["a"], dx, dy }, ORTHOGONAL);
      expect(slanted(after)).toEqual(["other"]);
      expect(pointsOf(after, "placed")[0]).toEqual([20 + dx, 40 + dy]);
      expect(edgeOf(after, "placed").placed).toEqual({ source: quarter });
      expect(edgeOf(after, "other")).toBe(edgeOf(diagram, "other"));
    }
  });
});

describe("moving a member of a frame (AC-22, AC-23)", () => {
  const diagram: Diagram = {
    shapes: [
      frame("outer", [0, 0, 400, 300]),
      frame("f", [10, 10, 260, 100], "outer"),
      shape("a", [20, 20, 40, 40], "f"),
      shape("b", [200, 20, 40, 40], "f"),
      shape("free", [600, 20, 40, 40]),
    ],
    edges: [
      edge("inside", "a", "b", [
        [60, 30],
        [100, 60],
        [150, 25],
        [200, 30],
      ]),
      edge("to-frame", "free", "outer", [
        [600, 40],
        [400, 60],
      ]),
      edge("untouched", "free", "free", [
        [640, 30],
        [660, 30],
        [640, 50],
      ]),
    ],
  };

  it("keeps the bend points of an edge inside and fits both ends", () => {
    const after = move(diagram, ["a"], 0, 5);
    const points = pointsOf(after, "inside");
    expect(points.slice(1, -1)).toEqual([
      [100, 60],
      [150, 25],
    ]);
    expect(points[0]?.[0]).toBe(60);
    expect(points.at(-1)?.[0]).toBe(200);
  });

  it("moves the whole route if both shapes move", () => {
    const after = move(diagram, ["a", "b"], 3, 4);
    expect(pointsOf(after, "inside")).toEqual(
      shifted(pointsOf(diagram, "inside"), 3, 4),
    );
  });

  it("grows the frames around a member dragged over the border, and re-draws their edges", () => {
    const after = move(diagram, ["b"], 260, 0);
    expect(boxOf(after, "b")).toEqual([460, 20, 40, 40]);
    expect(boxOf(after, "f")).toEqual([10, 10, 500, 100]);
    expect(boxOf(after, "outer")).toEqual([0, 0, 520, 300]);
    expect(pointsOf(after, "to-frame").at(-1)?.[0]).toBe(520);
    expect(edgeOf(after, "untouched")).toBe(edgeOf(diagram, "untouched"));
  });

  it("grows to the left and up, with the label band on its side", () => {
    expect(boxOf(move(diagram, ["a"], -30, -40), "f")).toEqual([
      -20, -30, 290, 140,
    ]);
    const onTop: Diagram = {
      shapes: [
        frame("f", [0, 0, 100, 100], undefined, { labelSide: "top" }),
        shape("a", [20, 40, 40, 40], "f"),
      ],
      edges: [],
    };
    expect(boxOf(move(onTop, ["a"], 0, -20), "f")).toEqual([0, -10, 100, 110]);
  });

  it("never shrinks a frame", () => {
    expect(boxOf(move(diagram, ["b"], -100, 0), "f")).toEqual([
      10, 10, 260, 100,
    ]);
  });
});

const CENTRE: DiagramEdge["points"] = [
  [100, 25],
  [400, 25],
];
const diagramWith = (...edges: DiagramEdge[]): Diagram => ({
  shapes: [
    frame("f", [-10, -10, 700, 300]),
    shape("a", [0, 0, 100, 50], "f"),
    shape("b", [400, 0, 100, 50], "f"),
  ],
  edges,
});
const single = diagramWith(edge("e", "a", "b", CENTRE));
const overlap = (diagram: Diagram) => move(diagram, ["a"], 380, 0);

describe("edges inside a frame without bend points (AC-22)", () => {
  it("become a loop over an overlap, and are straight again after a second drag", () => {
    const looped = overlap(single);
    expect(pointsOf(looped, "e")).toHaveLength(4);
    expect(pointsOf(move(looped, ["a"], -380, 0), "e")).toEqual(CENTRE);
  });

  it("forget the loop also after both shapes moved, or more drags over the overlap", () => {
    const moved = move(overlap(single), ["a", "b"], 10, 20);
    expect(pointsOf(moved, "e")).toHaveLength(4);
    const again = move(moved, ["a"], 5, 5);
    expect(pointsOf(again, "e")).toHaveLength(4);
    expect(pointsOf(move(again, ["a"], -385, -5), "e")).toEqual(
      shifted(CENTRE, 10, 20),
    );
  });

  it("forget the loop also after one of its ends was placed", () => {
    const end = { side: "bottom", at: 0.5 } as const;
    const placed = moveEnd(overlap(single), "e", "source", end);
    expect(pointsOf(placed, "e")).toHaveLength(4);
    const apart = pointsOf(move(placed, ["a"], -380, 0), "e");
    expect(apart).toHaveLength(2);
    expect(apart[0]).toEqual([50, 50]);
  });
});

describe("parallel edges inside a frame (AC-22)", () => {
  it("stay side by side, also after an overlap", () => {
    const parallel = diagramWith(
      edge("e1", "a", "b", CENTRE),
      edge("e2", "b", "a", CENTRE.toReversed()),
    );
    const sideBySide = (diagram: Diagram, y: number) => {
      const ys = ["e1", "e2"].map((id) => pointsOf(diagram, id));
      expect(ys.map((points) => points.map((point) => point[1]))).toEqual([
        [y - 6, y - 6],
        [y + 6, y + 6],
      ]);
    };
    sideBySide(move(parallel, ["a"], 50, 0), 25);
    const looped = overlap(parallel);
    const [first, second] = ["e1", "e2"].map((id) => pointsOf(looped, id));
    expect([first?.length, second?.length]).toEqual([4, 4]);
    expect(first?.[1]?.[0]).not.toBe(second?.[1]?.[0]);
    sideBySide(move(looped, ["a"], -380, 0), 25);
  });

  it("leave edges with bend points or placed ends out of the spreading", () => {
    const bent: DiagramEdge["points"] = [
      [100, 25],
      [250, 100],
      [400, 25],
    ];
    const placed = { source: { side: "right", at: 0.25 } } as const;
    const mixed = diagramWith(
      edge("bent", "a", "b", bent),
      edge("e", "a", "b", CENTRE),
      edge("placed", "a", "b", CENTRE, { placed }),
    );
    const after = move(mixed, ["a"], 50, 0);
    expect(pointsOf(after, "e")).toEqual([
      [150, 25],
      [400, 25],
    ]);
    expect(pointsOf(after, "bent")[1]).toEqual([250, 100]);
    expect(pointsOf(after, "placed")[0]).toEqual([150, 12.5]);
  });

  it("keep bend points that look like a loop but come from a file", () => {
    const { points } = edgeOf(overlap(single), "e");
    const opened = diagramWith(edge("e", "a", "b", points));
    const after = pointsOf(move(opened, ["a"], 10, 0), "e");
    expect(after.slice(1, -1)).toEqual(points.slice(1, -1));
  });
});

describe("moving a frame or container (AC-23)", () => {
  const around = (outside: Diagram["shapes"][number]): Diagram => ({
    shapes: [
      outside,
      shape("a", [20, 20, 40, 40], "f"),
      shape("b", [200, 20, 40, 40], "f"),
      shape("free", [600, 20, 40, 40]),
    ],
    edges: [
      edge("inside", "a", "b", [
        [60, 30],
        [100, 60],
        [200, 30],
      ]),
      edge("across", "b", "free", [
        [240, 40],
        [300, 90],
        [600, 40],
      ]),
    ],
  });

  it.each([
    ["frame", around(frame("f", [10, 10, 260, 100]))],
    [
      "container",
      around(shape("f", [10, 10, 260, 100], undefined, "container")),
    ],
  ])("takes everything in a %s along", (_, diagram) => {
    const after = move(diagram, ["f", "a"], 10, 100);
    expect(boxOf(after, "f")).toEqual([20, 110, 260, 100]);
    expect(boxOf(after, "a")).toEqual([30, 120, 40, 40]);
    expect(boxOf(after, "b")).toEqual([210, 120, 40, 40]);
    expect(pointsOf(after, "inside")).toEqual(
      shifted(pointsOf(diagram, "inside"), 10, 100),
    );
    expect(pointsOf(after, "across")).toHaveLength(2);
  });

  it("does not resize a moved frame whose members stick out", () => {
    const diagram = around(frame("f", [10, 10, 100, 60]));
    expect(boxOf(move(diagram, ["f"], 5, 0), "f")).toEqual([15, 10, 100, 60]);
  });

  it("keeps the size of a container when a member is dragged out", () => {
    const diagram = around(
      shape("f", [10, 10, 260, 100], undefined, "container"),
    );
    expect(boxOf(move(diagram, ["b"], 500, 0), "f")).toEqual([
      10, 10, 260, 100,
    ]);
  });

  it("moves the grid when a bar or heading is dragged, and grows the frame around it", () => {
    const diagram: Diagram = {
      shapes: [
        frame("f", [0, 0, 200, 150]),
        grid("g", [10, 10, 130, 100], "f"),
        shape("c1", [50, 36, 30, 44], "g", "bar"),
        shape("hc", [50, 20, 60, 12], "g", "heading"),
      ],
      edges: [],
    };
    for (const id of ["c1", "hc"]) {
      const after = move(diagram, [id], 100, 0);
      expect(boxOf(after, "g")).toEqual([110, 10, 130, 100]);
      expect(boxOf(after, "c1")).toEqual([150, 36, 30, 44]);
      expect(boxOf(after, "hc")).toEqual([150, 20, 60, 12]);
      expect(boxOf(after, "f")).toEqual([0, 0, 250, 150]);
    }
  });
});
