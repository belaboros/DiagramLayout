import {
  nearestEnd,
  pointOfEnd,
  registerAlgorithm,
  type LayoutOptions,
  type Point,
} from "@diagram-layout/edge-layouter";
import { describe, expect, it } from "vitest";
import { layOutAll, moveShapes, type Diagram } from "../src/index.ts";
import { label } from "./looks.ts";
import { movedPair } from "./moved-pairs.ts";
import {
  edge,
  edgeOf,
  frame,
  IMPROVED,
  ORTHOGONAL,
  pointsOf,
  ROUTING,
  shape,
  slanted,
} from "./support.ts";

const ontology: Diagram = {
  shapes: [
    frame("f", [0, 0, 300, 100]),
    shape("a", [10, 10, 40, 40], "f"),
    shape("b", [200, 10, 40, 40], "f"),
    shape("c", [0, 200, 40, 40]),
    shape("d", [200, 200, 40, 40]),
  ],
  edges: [
    edge(
      "inside",
      "a",
      "b",
      [
        [50, 20],
        [100, 5],
        [200, 20],
      ],
      {
        placed: { source: { side: "right", at: 0.25 } },
        label: label(3, 4),
      },
    ),
    edge(
      "across",
      "a",
      "c",
      [
        [30, 50],
        [90, 150],
        [20, 200],
      ],
      {
        placed: { target: { side: "top", at: 0.5 } },
        label: label(5, 6),
      },
    ),
    edge("attached", "f", "c", [
      [0, 90],
      [0, 210],
    ]),
    edge("outside", "c", "d", [
      [40, 230],
      [100, 300],
      [200, 230],
    ]),
  ],
};

const after = layOutAll(ontology, ROUTING);

describe("layOutAll with a frame (AC-18)", () => {
  it("leaves an edge inside a frame exactly as it is", () => {
    expect(edgeOf(after, "inside")).toBe(edgeOf(ontology, "inside"));
  });

  it("lays out the edges across, attached to and outside the frame", () => {
    for (const id of ["across", "attached", "outside"])
      expect(pointsOf(after, id)).toHaveLength(2);
    expect(pointsOf(after, "outside")).toEqual([
      [40, 220],
      [200, 220],
    ]);
  });

  it("makes the placed ends of these edges automatic and keeps the label offsets", () => {
    expect(edgeOf(after, "across").placed).toBeUndefined();
    expect(edgeOf(after, "across").label).toEqual(label(5, 6));
  });

  it("changes neither the shapes nor the input", () => {
    expect(after.shapes).toBe(ontology.shapes);
    expect(pointsOf(ontology, "outside")).toHaveLength(3);
  });
});

describe("layOutAll with center-to-center improved (spec 0002, AC-12)", () => {
  it("makes placed ends automatic, except inside a frame", () => {
    // "c" is in the way between "a" and "below".
    const blocked: Diagram = {
      shapes: [...ontology.shapes, shape("below", [10, 400, 40, 40])],
      edges: [
        ...ontology.edges,
        edge(
          "blocked",
          "a",
          "below",
          [
            [30, 50],
            [30, 400],
          ],
          { placed: { source: { side: "bottom", at: 0.5 } } },
        ),
      ],
    };
    const improved = layOutAll(blocked, IMPROVED);
    expect(edgeOf(improved, "inside")).toBe(edgeOf(blocked, "inside"));
    for (const id of ["across", "attached", "outside", "blocked"]) {
      expect(edgeOf(improved, id).placed).toBeUndefined();
      expect(pointsOf(improved, id)).toHaveLength(2);
    }
    expect(pointsOf(improved, "blocked")).not.toEqual(
      pointsOf(layOutAll(blocked, ROUTING), "blocked"),
    );
  });
});

describe("layOutAll with orthogonal (spec 0008, AC-12)", () => {
  it("leaves edges inside frames, and makes the other ends automatic", () => {
    const laidOut = layOutAll(ontology, ORTHOGONAL);
    expect(edgeOf(laidOut, "inside")).toBe(edgeOf(ontology, "inside"));
    expect(slanted(laidOut)).toEqual(["inside"]);
    for (const id of ["across", "attached", "outside"])
      expect(edgeOf(laidOut, id).placed).toBeUndefined();
    expect(layOutAll(laidOut, ORTHOGONAL)).toBe(laidOut);
  });
});

describe("layOutAll (AC-19)", () => {
  it("lays out an edge inside a container", () => {
    const drawio: Diagram = {
      shapes: [
        shape("box", [0, 0, 300, 100], undefined, "container"),
        shape("a", [10, 10, 40, 40], "box"),
        shape("b", [200, 10, 40, 40], "box"),
      ],
      edges: [
        edge("e", "a", "b", [
          [50, 20],
          [100, 5],
          [200, 20],
        ]),
      ],
    };
    expect(pointsOf(layOutAll(drawio, ROUTING), "e")).toEqual([
      [50, 30],
      [200, 30],
    ]);
  });

  it("returns the same object if nothing changes", () => {
    expect(layOutAll(after, ROUTING)).toBe(after);
    const empty: Diagram = { shapes: [], edges: [] };
    expect(layOutAll(empty, ROUTING)).toBe(empty);
  });

  it("makes a placed end automatic even where the line stays the same", () => {
    const placed: Diagram = {
      ...after,
      edges: after.edges.map((one) =>
        one.id === "outside"
          ? { ...one, placed: { source: { side: "right", at: 0.5 } } }
          : one,
      ),
    };
    expect(
      edgeOf(layOutAll(placed, ROUTING), "outside").placed,
    ).toBeUndefined();
  });

  it("uses the chosen algorithm and distance", () => {
    const seen: Partial<LayoutOptions>[] = [];
    const remove = registerAlgorithm({
      id: "test",
      name: "Test",
      route: ({ edges, parallelGap }) => {
        seen.push({ parallelGap });
        return Object.fromEntries(
          edges.map(({ id }) => [
            id,
            [
              [1, 1],
              [2, 2],
            ],
          ]),
        );
      },
    });
    try {
      const other = layOutAll(ontology, { algorithm: "test", parallelGap: 7 });
      expect(pointsOf(other, "outside")).toEqual([
        [1, 1],
        [2, 2],
      ]);
      expect(seen).toEqual([{ parallelGap: 7 }]);
    } finally {
      remove();
    }
  });
});

describe("layOutAll after shapes were moved together", () => {
  const SEEDS = Array.from({ length: 500 }, (_, seed) => seed);

  it("returns the same object, because the layout is already as computed", () => {
    const changed = SEEDS.filter((seed) => {
      const { diagram, moves } = movedPair(seed);
      let moved = layOutAll(diagram, ROUTING);
      return moves.some((move) => {
        moved = moveShapes(moved, move, ROUTING);
        return layOutAll(moved, ROUTING) !== moved;
      });
    });
    expect(changed).toEqual([]);
  });

  it("leaves the ends on the outlines", () => {
    for (const seed of SEEDS) {
      const { diagram, moves } = movedPair(seed);
      const moved = layOutAll(
        moves.reduce(
          (before, move) => moveShapes(before, move, ROUTING),
          layOutAll(diagram, ROUTING),
        ),
        ROUTING,
      );
      for (const { source, target, points } of moved.edges) {
        expect(distanceToShape(moved, source, points.at(0))).toBeLessThan(0.02);
        expect(distanceToShape(moved, target, points.at(-1))).toBeLessThan(
          0.02,
        );
      }
    }
  });
});

function distanceToShape(
  { shapes }: Diagram,
  id: string,
  point: Point = [NaN, NaN],
): number {
  const found = shapes.find((one) => one.id === id);
  if (!found) return NaN;
  const [x, y] = pointOfEnd(nearestEnd(point, found), found);
  return Math.hypot(x - point[0], y - point[1]);
}
