import { expect, it } from "vitest";
import { layoutEdges } from "../src/index.ts";
import { randomDiagram } from "./random-diagrams.ts";

/** AC-33; CI machines are slower and shared. */
const LIMIT_MS = process.env["CI"] ? 400 : 100;

it("lays out 300 edges between 200 shapes within the limit", () => {
  const input = randomDiagram(1, 200, 300);
  const times = Array.from({ length: 5 }, () => {
    const start = performance.now();
    layoutEdges(input, { algorithm: "center-to-center" });
    return performance.now() - start;
  });
  // The first run, before the code is compiled, counts too.
  expect(Math.max(...times)).toBeLessThan(LIMIT_MS);
});
