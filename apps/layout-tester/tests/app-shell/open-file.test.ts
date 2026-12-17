// @vitest-environment jsdom
import { expect, test } from "vitest";
import { readOntology } from "../../src/app-shell/open-file.ts";
import { filesOf, fixture, TURTLE } from "../ontology-import/support.ts";

test("an ontology layout is opened with its problems as messages (AC-12)", () => {
  const { [TURTLE]: turtle, ...layouts } = fixture("acme-b-v2.0");
  expect(turtle).toBeDefined();
  const open = (texts: Record<string, string>) =>
    readOntology(filesOf(texts, 2));

  const complete = open({ ...layouts, [TURTLE]: turtle ?? "" });
  expect(complete.messages).toEqual([]);
  const withoutTurtle = open(layouts);
  expect(withoutTurtle.diagram.shapes).toHaveLength(
    complete.diagram.shapes.length,
  );
  expect(withoutTurtle.messages.map(({ kind }) => kind)).toEqual([
    "problem",
    "problem",
  ]);
});
