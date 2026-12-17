import { edgesInsideFrames } from "@diagram-layout/diagram-editor";
import { expect, test } from "vitest";
import { readOntologyLayout } from "../../src/ontology-import/index.ts";
import {
  box,
  filesOf,
  fixture,
  IRI,
  key,
  layoutName,
  layoutText,
  measure,
  turtle,
  TURTLE,
} from "./support.ts";

const ONTOLOGY = turtle(`
  :A a owl:Class ; rdfs:label "Alpha" . :B a owl:Class ; rdfs:label "Beta" .
  :uses a owl:ObjectProperty ; rdfs:label "works with" ; rdfs:domain :A ; rdfs:range :B .
`);
const uses = key("property", "A", "uses", "B");
const points = [
  [150, 25],
  [300, 25],
];
const LAYOUT = layoutText(6, {
  nodes: { [`${IRI}A`]: box(0, 0), [`${IRI}B`]: box(300, 0) },
  edges: { [uses]: { points } },
});
const open = (texts: Record<string, string>, level: 1 | 2 | 3 = 1) =>
  readOntologyLayout(filesOf(texts, level), measure);
const openWith = (ontology?: string, layout = LAYOUT) =>
  open({
    [layoutName(1)]: layout,
    ...(ontology === undefined ? {} : { [TURTLE]: ontology }),
  });
type Opened = ReturnType<typeof open>;
const namesOf = ({ diagram }: Opened) =>
  diagram.shapes.map(({ lines }) => lines[0]?.text);
const labelsOf = ({ diagram }: Opened) =>
  diagram.edges.map(({ label }) => label?.lines[0]?.text);

test("names, kinds and colours come from the Turtle file", () => {
  const opened = openWith(ONTOLOGY);
  expect(namesOf(opened)).toEqual(["Alpha", "Beta"]);
  expect(labelsOf(opened)).toEqual(["works with"]);
  expect(opened.messages).toEqual([]);
});

test("the oldest and the newest version give the same shapes and routes (AC-11)", () => {
  const openVersion = (version: number, more: object = {}) =>
    openWith(
      ONTOLOGY,
      JSON.stringify({ ...JSON.parse(LAYOUT), version, ...more }),
    );
  const settings = {
    lineShape: "orthogonal",
    autoLayout2: { direction: "down", grid: 10, rowArrows: [], rules: [] },
  };
  const { diagram, messages } = openVersion(7, settings);
  expect(diagram.shapes[1]).toMatchObject(box(300, 0));
  expect(diagram.edges[0]?.points).toEqual(points);
  expect(messages).toEqual([]);
  expect(openVersion(1)).toEqual({ diagram, messages });
});

test.each([
  ["missing", undefined, "Not found"],
  ["broken", `${ONTOLOGY} oops`, "line"],
])(
  "with a %s Turtle file the names are the last parts of the identifiers (AC-12)",
  (_, ontology, reason) => {
    const opened = openWith(ontology);
    expect(namesOf(opened)).toEqual(["A", "B"]);
    expect(labelsOf(opened)).toEqual(["uses"]);
    expect(opened.diagram.edges[0]?.points).toEqual(points);
    expect(opened.messages).toHaveLength(1);
    expect(opened.messages[0]).toContain(TURTLE);
    expect(opened.messages[0]).toContain(reason);
  },
);

test("elements that the Turtle file lacks are shown in a neutral look, and a message names them (AC-12)", () => {
  const opened = openWith(turtle(':A a owl:Class ; rdfs:label "Alpha" .'));
  expect(namesOf(opened)).toEqual(["Alpha", "B"]);
  expect(labelsOf(opened)).toEqual(["uses"]);
  const [known, unknown] = opened.diagram.shapes;
  expect(unknown?.look.fill).not.toBe(known?.look.fill);
  expect(opened.messages).toEqual([expect.stringMatching(/B, .*uses/)]);
});

test("elements that are only in the Turtle file are not shown (FR-12)", () => {
  const layout = layoutText(6, { nodes: { [`${IRI}A`]: box(0, 0) } });
  const { diagram, messages } = openWith(ONTOLOGY, layout);
  expect(diagram.shapes).toHaveLength(1);
  expect(diagram.edges).toEqual([]);
  expect(messages).toEqual([]);
});

test("an edge whose shape isn't in the file is left out with a message", () => {
  const layout = layoutText(6, {
    nodes: { [`${IRI}A`]: box(0, 0) },
    edges: { [uses]: { points }, odd: { points } },
  });
  const { diagram, messages } = openWith(ONTOLOGY, layout);
  expect(diagram.edges).toEqual([]);
  expect(messages).toEqual([expect.stringContaining("2 edges")]);
});

const TEN = Array.from({ length: 10 }, (_, i) => `s${String(i)}`);

test("a message doesn't list more than a few names", () => {
  const nodes = Object.fromEntries(TEN.map((n) => [IRI + n, box(0, 0)]));
  const { messages } = openWith(ONTOLOGY, layoutText(6, { nodes }));
  expect(messages[0]).toContain("s4 and 5 more");
});

test("a file that isn't a layout can't be opened", () => {
  expect(() => openWith(ONTOLOGY, "{}")).toThrow("not an ontology layout");
});

const STEPS = `http://analytical.platform.acme.org#`;
const isStep = (id: string) =>
  ["LAB_to_DEV", "Approval1"].some((name) => id.includes(STEPS + name));

test("edges between members from a lower level are inside the frame, if its file is there (AC-36)", () => {
  const texts = fixture("acme-v4.0");
  const insideOf = ({ diagram }: Opened) =>
    [...edgesInsideFrames(diagram)].filter(isStep);
  const complete = open(texts, 3);
  expect(insideOf(complete).length).toBeGreaterThan(0);

  const { [layoutName(2)]: removed, ...rest } = texts;
  expect(removed).toBeDefined();
  const incomplete = open(rest, 3);
  expect(incomplete.diagram.shapes).toHaveLength(
    complete.diagram.shapes.length,
  );
  expect(insideOf(incomplete)).toEqual([]);
  expect(incomplete.messages).toHaveLength(1);
  expect(incomplete.messages[0]).toContain(`${layoutName(2)}: Not found`);
  expect(incomplete.messages[0]).toContain("productionization");
});

test("a lower level that is broken is reported like a missing one", () => {
  const texts = { ...fixture("acme-v4.0"), [layoutName(2)]: "{" };
  const { messages } = open(texts, 3);
  expect(messages).toEqual([expect.stringContaining("not valid JSON")]);
});
