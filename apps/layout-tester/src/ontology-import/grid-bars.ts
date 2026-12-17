// Which bars of a crossing grid are its columns, in which order they are, and where its dots are. The file only
// stores the box and the bars; the rest follows from the ontology.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/model/grids.ts at 9c1f0ad (Apache 2.0).
import type { GridSizes } from "@diagram-layout/diagram-editor";
import type { GridAxis } from "./layout-file.ts";
import type { DefinedGrid } from "./members.ts";
import { byCode, type Level, type Link, type Ontology } from "./ontology.ts";

export interface GridInput {
  id: string;
  /** Columns, rows and headings. */
  bars: readonly string[];
  /** Absent if no file describes the grid, or if nothing is known about the types of the bars. */
  choice: DefinedGrid | undefined;
  ontology: Ontology;
  /** The level of the opened file. */
  level: Level;
}

export type Bars = Pick<GridSizes, "columns" | "rows">;

/** The two classes, if they are headings. */
export function headingsIn({
  choice,
  bars,
}: GridInput): { columns: string; rows: string } | undefined {
  if (!choice?.classShapes) return undefined;
  const [columns, rows] = [choice.columns.class, choice.rows.class];
  const areShown = bars.includes(columns) && bars.includes(rows);
  return areShown && columns !== rows ? { columns, rows } : undefined;
}

const isShownAt = ({ terms }: Ontology, link: Link, level: Level) =>
  link.level <= level &&
  [link.source, link.target].every(
    (end) => (terms.get(end)?.level ?? Infinity) <= level,
  );

/** What is linked to the grid at a level. */
function linkedTo(ontology: Ontology, id: string, level: Level): Set<string> {
  const others = [...ontology.links.values()]
    .filter((link) => isShownAt(ontology, link, level))
    .flatMap(({ source, target }) => {
      if (source === id) return [target];
      return target === id ? [source] : [];
    });
  return new Set(others);
}

/**
 * The order that the user chose, then the bars of the level that made the grid, then the others; among them the
 * closed list of the class and the order of the Turtle file count.
 */
function inOrder(
  ontology: Ontology,
  axis: GridAxis,
  bars: readonly string[],
  early: ReadonlySet<string>,
): string[] {
  const orders = [
    axis.order ?? [],
    ontology.closedLists.get(axis.class) ?? [],
    ontology.order,
  ];
  const ranks = orders.map((order) => {
    const rank = new Map(order.map((iri, i) => [iri, i]));
    return (bar: string) => rank.get(bar) ?? order.length;
  });
  const [chosen, ...others] = ranks;
  const isLate = (bar: string) => (early.has(bar) ? 0 : 1);
  const keys = [...(chosen ? [chosen] : []), isLate, ...others];
  return bars.toSorted((a, b) => {
    const key = keys.find((rank) => rank(a) !== rank(b));
    return key ? key(a) - key(b) : byCode(a, b);
  });
}

/** The columns and rows among the bars, which are given without the headings. Without a choice all are rows. */
export function splitBars(
  { id, choice, ontology }: GridInput,
  bars: readonly string[],
): Bars {
  if (!choice) return { columns: [], rows: bars };
  const classOfColumns = choice.columns.class;
  const isColumn = (bar: string) =>
    [...ontology.links.values()].some(
      ({ kind, source, target }) =>
        kind === "type" && source === bar && target === classOfColumns,
    );
  const early = linkedTo(ontology, id, choice.level);
  const order = (axis: GridAxis, some: readonly string[]) =>
    inOrder(ontology, axis, some, early);
  return {
    columns: order(choice.columns, bars.filter(isColumn)),
    rows: order(
      choice.rows,
      bars.filter((bar) => !isColumn(bar)),
    ),
  };
}

/** Where a column and a row are linked, in either direction. */
export function dotsOf(
  { ontology, level }: GridInput,
  { columns, rows }: Bars,
) {
  const pairs = new Set(
    [...ontology.links.values()]
      .filter((link) => isShownAt(ontology, link, level))
      .flatMap(({ source, target }) => [
        `${source} ${target}`,
        `${target} ${source}`,
      ]),
  );
  return columns.flatMap((column) =>
    rows
      .filter((row) => pairs.has(`${column} ${row}`))
      .map((row) => ({ column, row })),
  );
}
