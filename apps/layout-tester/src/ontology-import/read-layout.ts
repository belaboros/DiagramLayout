// An ontology layout file, with its Turtle file and the files of the lower levels, to a diagram. Places and routes
// are as stored (FR-11); names, kinds and colours come from the Turtle file (FR-12).
import {
  arrangeGrid,
  type Box,
  type Diagram,
  type DiagramEdge,
  type DiagramShape,
  type TextLine,
} from "@diagram-layout/diagram-editor";
import { drawableBox, gridSizes, type TextMeasurer } from "./grid.ts";
import { EDGE, FRAME, LABEL_MARGIN } from "./guide.ts";
import { parseLayoutFile, type LayoutFile } from "./layout-file.ts";
import {
  barLook,
  edgeLook,
  frameLook,
  labelOf,
  nameOf,
  partsOfKey,
  plainLook,
} from "./look.ts";
import { settleLevels, type LevelFile, type SettledLevels } from "./members.ts";
import { messagesOf } from "./messages.ts";
import type { Level, Ontology } from "./ontology.ts";
import { readTurtle } from "./turtle/read.ts";

/** A file beside the layout file, or the reason why it can't be read. */
type CompanionText =
  { name: string; text: string } | { name: string; problem: string };

export interface OntologyFiles {
  /** The layout file that is opened, and its level. */
  text: string;
  level: Level;
  turtle: CompanionText;
  /** From level 1 to the one below the opened file. */
  lowerLevels: readonly CompanionText[];
}

export interface OntologyLayout {
  diagram: Diagram;
  /** What couldn't be shown as in the ontology diagram editor, and why. */
  messages: string[];
}

const LEVELS: readonly Level[] = [1, 2, 3, 4];

const NOTHING_KNOWN: Ontology = {
  terms: new Map(),
  links: new Map(),
  closedLists: new Map(),
  order: [],
};

/** Without a full stop, because more text follows it. */
const reasonOf = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).replace(/\.$/, "");

function readOntology(
  turtle: CompanionText,
): { ontology: Ontology } | { problem: string } {
  if ("problem" in turtle) return { problem: turtle.problem };
  try {
    return { ontology: readTurtle(turtle.text) };
  } catch (error) {
    return { problem: reasonOf(error) };
  }
}

function readLevel(companion: CompanionText, level: Level): LevelFile {
  const { name } = companion;
  if ("problem" in companion)
    return { level, name, problem: companion.problem };
  try {
    return { level, name, file: parseLayoutFile(companion.text) };
  } catch (error) {
    return { level, name, problem: reasonOf(error) };
  }
}

interface Context {
  opened: LayoutFile;
  settled: SettledLevels;
  ontology: Ontology;
  level: Level;
  measure: TextMeasurer;
}

/** The width of a frame that its label needs. */
const labelWidth = (lines: readonly TextLine[], measure: TextMeasurer) => {
  const widths = lines.map(({ text, font }) => measure(text, font));
  return Math.ceil(Math.max(0, ...widths)) + LABEL_MARGIN;
};

/** What every shape has, besides its look. */
function baseOf({ settled }: Context, id: string, box: Box) {
  const parent = settled.parents.get(id);
  return { id, ...box, ...(parent === undefined ? {} : { parent }) };
}

function frameShapes(context: Context): DiagramShape[] {
  const { opened, ontology, measure } = context;
  return [...opened.frames].map(([id, { box }]) => {
    const look = frameLook(ontology, id);
    return {
      ...baseOf(context, id, box),
      ...look,
      role: "frame",
      textAt: "bottom-left",
      frame: { ...FRAME, minWidth: labelWidth(look.lines, measure) },
    };
  });
}

/** A grid and everything in it. */
function gridShapes(context: Context, id: string): DiagramShape[] {
  const { opened, settled, ontology, level, measure } = context;
  const entry = opened.grids.get(id);
  if (!entry) return [];
  const look = frameLook(ontology, id);
  const choice = ontology.terms.size > 0 ? settled.grids.get(id) : undefined;
  const grid = gridSizes(
    { id, bars: entry.bars, choice, ontology, level },
    labelWidth(look.lines, measure),
    measure,
  );
  const base = baseOf(context, id, drawableBox(entry.box, grid));
  const { boxes } = arrangeGrid(base, grid);
  const columns = new Set(grid.columns);
  const { headings } = grid;
  const partOf = (bar: string): DiagramShape[] => {
    const box = boxes.get(bar);
    if (!box) return [];
    const part = { ...baseOf(context, bar, box), textAt: "middle" } as const;
    if (bar === headings?.columns.id || bar === headings?.rows.id) {
      const turned = bar === headings.rows.id ? { turned: true } : {};
      return [
        { ...part, ...plainLook(ontology, bar), role: "heading", ...turned },
      ];
    }
    const direction = columns.has(bar) ? "column" : "row";
    return [{ ...part, ...barLook(ontology, bar, direction), role: "bar" }];
  };
  return [
    { ...base, ...look, role: "grid", textAt: "bottom-left", grid },
    ...entry.bars.flatMap(partOf),
  ];
}

function plainShapes(context: Context): DiagramShape[] {
  return [...context.opened.nodes].map(([id, box]) => ({
    ...baseOf(context, id, box),
    ...plainLook(context.ontology, id),
    role: "shape",
    textAt: "middle",
  }));
}

/** Undefined if a shape of the edge isn't in the file. */
function edgeOf(
  { opened, ontology }: Context,
  shapes: ReadonlyMap<string, DiagramShape>,
  id: string,
): DiagramEdge | undefined {
  const route = opened.edges.get(id);
  const ends = partsOfKey(id);
  const source = shapes.get(ends?.source ?? "");
  const target = shapes.get(ends?.target ?? "");
  if (!route || !source || !target) return undefined;
  const look = edgeLook(ontology, id, source);
  const text = labelOf(ontology, id);
  const { dx, dy } = route.label ?? { dx: 0, dy: 0 };
  const line = { text, font: EDGE.font, color: look.stroke };
  return {
    id,
    source: source.id,
    target: target.id,
    points: route.points,
    ...(route.placed ? { placed: route.placed } : {}),
    look,
    ...(text === "" ? {} : { label: { lines: [line], dx, dy } }),
  };
}

/** Fails with a reason if the opened file can't be read; any other problem gives a message. */
export function readOntologyLayout(
  { text, level, turtle, lowerLevels }: OntologyFiles,
  measure: TextMeasurer,
): OntologyLayout {
  const opened = parseLayoutFile(text);
  const lower = LEVELS.slice(0, level - 1).flatMap((one, i) => {
    const companion = lowerLevels[i];
    return companion ? [readLevel(companion, one)] : [];
  });
  const name = "The opened file";
  const settled = settleLevels([...lower, { level, name, file: opened }]);
  const read = readOntology(turtle);
  const ontology = "ontology" in read ? read.ontology : NOTHING_KNOWN;
  const context = { opened, settled, ontology, level, measure };

  const shapes = [
    ...frameShapes(context),
    ...[...opened.grids.keys()].flatMap((id) => gridShapes(context, id)),
    ...plainShapes(context),
  ];
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  const edges = [...opened.edges.keys()].flatMap(
    (id) => edgeOf(context, byId, id) ?? [],
  );
  const unknownShapes = shapes
    .filter(({ id }) => !ontology.terms.has(id))
    .map(({ id }) => nameOf(ontology, id));
  const unknownEdges = edges
    .filter(({ id }) => !ontology.links.has(id))
    .map(({ id, source, target }) =>
      [source, target]
        .map((end) => nameOf(ontology, end))
        .join(` ${labelOf(ontology, id)} `),
    );
  const messages = messagesOf({
    turtle: turtle.name,
    turtleProblem: "problem" in read ? read.problem : undefined,
    unknown: [...unknownShapes, ...unknownEdges],
    incomplete: settled.incomplete.map(({ frames, ...one }) => ({
      ...one,
      frames: frames.map((id) => nameOf(ontology, id)),
    })),
    unsplitGrids: shapes.flatMap((shape) =>
      shape.role === "grid" && !shape.grid.headings && !shape.grid.classNames
        ? [nameOf(ontology, shape.id)]
        : [],
    ),
    lostEdges: opened.edges.size - edges.length,
  });
  return { diagram: { shapes, edges }, messages };
}
