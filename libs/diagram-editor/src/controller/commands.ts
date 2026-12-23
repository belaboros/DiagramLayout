// What the built-in items do, and the host's commands (FR-11, FR-21). Each one tells a `command` event, or an
// `error` event when it throws.
import { listAlgorithms } from "@diagram-layout/edge-layouter";
import { toDrawio } from "../drawio/to-drawio.ts";
import { layOutAll } from "../edits/lay-out-all.ts";
import type { Routing } from "../edits/routing.ts";
import {
  LAYOUT_NODES,
  LAYOUT_NODES_IDS,
  OPTION_ITEMS,
  withChoice,
} from "../items/layout-nodes.ts";
import { builtInDisabled, type ItemState } from "../items/resolve.ts";
import type { HostItem, ItemContext, ItemOptions } from "../items/types.ts";
import type { Diagram, Size } from "../model/diagram.ts";
import { layOutNodes } from "../node-layout/lay-out-nodes.ts";
import {
  DEFAULT_NODE_LAYOUT,
  type LayoutDirection,
  type NodeLayoutOptions,
} from "../node-layout/types.ts";
import type { Session } from "../session/session.ts";
import {
  contentBounds,
  fitView,
  zoomAt,
  type Viewport,
} from "../view/viewport.ts";
import { svgFileName } from "../svg/file-name.ts";
import { toSvg } from "../svg/to-svg.ts";
import { ZOOM_FACTOR } from "../view/wheel.ts";
import { download } from "./download.ts";
import {
  report,
  type CopyDetail,
  type Emitter,
  type SvgFile,
} from "./events.ts";

/** What `run` passes on: an algorithm, the grid's state, a picker's value, or what was right-clicked. */
export type RunArgument = string | boolean | ItemContext;

/** The options the commands read: the items, and the name of the SVG file. */
interface CommandOptions extends ItemOptions {
  svgFileName?: string;
}

/** The parts of an editor that its commands use. */
export interface CommandHost {
  session: Session;
  emitter: Emitter;
  options: () => CommandOptions;
  itemState: () => ItemState;
  routing: () => Routing;
  viewport: () => Viewport;
  pane: () => Size;
  setViewport: (viewport: Viewport) => void;
  setGrid: (shown: boolean) => void;
  setAlgorithm: (algorithm: string) => void;
  setNodeLayout: (options: NodeLayoutOptions) => void;
  /** Runs one node layout at a time; undefined while another one runs. */
  layOutOnce: <T>(work: () => Promise<T>) => Promise<T> | undefined;
}

interface Outcome {
  ok: boolean;
  detail?: CopyDetail;
  svg?: SvgFile;
}

type Command = (
  host: CommandHost,
  argument?: RunArgument,
) => Outcome | Promise<Outcome>;

const DONE: Outcome = { ok: true };

const diagramOf = (host: CommandHost): Diagram => {
  const { diagram } = host.session.state();
  if (!diagram) throw new Error("No diagram is open");
  return diagram;
};

const zoomBy =
  (factor: number): Command =>
  (host) => {
    const { w, h } = host.pane();
    host.setViewport(zoomAt(host.viewport(), factor, [w / 2, h / 2]));
    return DONE;
  };

/** The selected shapes, or the whole diagram; never an edge alone. */
function copy(host: CommandHost): Outcome | Promise<Outcome> {
  const { selection } = host.session.state();
  const diagram = diagramOf(host);
  if (diagram.shapes.length === 0)
    return { ok: false, detail: { refused: "empty" } };
  if (selection?.kind === "edge")
    return { ok: false, detail: { refused: "edge-alone" } };
  const ids = selection?.kind === "shapes" ? selection.ids : undefined;
  const { xml, shapes, edges } = toDrawio(diagram, ids);
  // Before anything is awaited: Safari only allows it as a part of the click.
  return navigator.clipboard
    .writeText(xml)
    .then(() => ({ ok: true, detail: { shapes, edges } }));
}

/** The whole diagram as an SVG file, downloaded and told (spec 0006, FR-7 to FR-10). */
function exportSvg(host: CommandHost): Outcome {
  const text = toSvg(diagramOf(host));
  const fileName = svgFileName(host.options().svgFileName);
  download(text, fileName, "image/svg+xml");
  return { ok: true, svg: { text, fileName } };
}

const nodeLayoutOf = (host: CommandHost) =>
  host.itemState().nodeLayout ?? DEFAULT_NODE_LAYOUT;

/** A pane this much wider than high gets layers from left to right (spec 0007, FR-4). */
const WIDE = 1.7;

function directionOf(host: CommandHost): LayoutDirection {
  const { direction } = nodeLayoutOf(host);
  if (direction !== "auto") return direction;
  const { w, h } = host.pane();
  return w > h * WIDE ? "right" : "down";
}

/** Keeps edges right-angled when a shape is moved after Layout Nodes (spec 0008, FR-10). */
function chooseRightAngled(host: CommandHost) {
  const found = listAlgorithms().find(({ rightAngled }) => rightAngled);
  if (found) host.setAlgorithm(found.id);
}

/** Drops the result if the diagram changed in the meantime (spec 0007, FR-14). */
async function applyNodeLayout(host: CommandHost): Promise<Outcome> {
  const { nodeLayouter } = host.options();
  if (!nodeLayouter) return { ok: false };
  const diagram = diagramOf(host);
  const laidOut = await layOutNodes(diagram, {
    layouter: nodeLayouter,
    options: { ...nodeLayoutOf(host), direction: directionOf(host) },
    routing: host.routing(),
  });
  if (host.session.state().diagram !== diagram) return { ok: false };
  host.session.edit(() => laidOut);
  chooseRightAngled(host);
  host.setViewport(fitView(laidOut, host.pane()));
  return DONE;
}

const setNodeLayout =
  (id: string): Command =>
  (host, argument) => {
    host.setNodeLayout(withChoice(nodeLayoutOf(host), id, argument));
    return DONE;
  };

const BUILT_IN_COMMANDS: Readonly<Record<string, Command>> = {
  layout: (host, argument) => {
    if (typeof argument === "string") host.setAlgorithm(argument);
    const laidOut = layOutAll(diagramOf(host), host.routing());
    host.session.edit(() => laidOut);
    return DONE;
  },
  [LAYOUT_NODES]: (host) =>
    host.layOutOnce(() => applyNodeLayout(host)) ?? { ok: false },
  ...Object.fromEntries(OPTION_ITEMS.map(({ id }) => [id, setNodeLayout(id)])),
  undo: (host) => {
    host.session.undo();
    return DONE;
  },
  redo: (host) => {
    host.session.redo();
    return DONE;
  },
  "select-all": (host) => {
    const ids = diagramOf(host).shapes.map(({ id }) => id);
    host.session.select(ids.length > 0 ? { kind: "shapes", ids } : undefined);
    return DONE;
  },
  copy,
  "export-svg": exportSvg,
  fit: (host) => {
    host.setViewport(fitView(diagramOf(host), host.pane()));
    return DONE;
  },
  "zoom-in": zoomBy(ZOOM_FACTOR),
  "zoom-out": zoomBy(1 / ZOOM_FACTOR),
  grid: (host, argument) => {
    host.setGrid(
      typeof argument === "boolean" ? argument : !host.itemState().grid,
    );
    return DONE;
  },
};

function hostItem(
  { items = [], contextMenu = {} }: ItemOptions,
  id: string,
): HostItem | undefined {
  const { shape = [], edge = [], canvas = [] } = contextMenu;
  return [...items, ...shape, ...edge, ...canvas].find(
    (item) => item.id === id,
  );
}

const contextOf = (argument: RunArgument | undefined): ItemContext => {
  if (typeof argument === "string") return { value: argument };
  return typeof argument === "object" ? argument : {};
};

/** The command for an id, or undefined if there is none or it is disabled now. */
function commandFor(host: CommandHost, id: string): Command | undefined {
  const isMissing =
    !host.options().nodeLayouter && LAYOUT_NODES_IDS.includes(id);
  const builtIn = isMissing ? undefined : BUILT_IN_COMMANDS[id];
  if (builtIn)
    return builtInDisabled(id, host.itemState()) ? undefined : builtIn;
  const item = hostItem(host.options(), id);
  if (!item || item.disabled) return undefined;
  return (_host, argument) => {
    item.action?.(contextOf(argument));
    return DONE;
  };
}

function fail(host: CommandHost, id: string, error: unknown) {
  if (host.emitter.has("error")) host.emitter.emit("error", { id, error });
  else report(error);
}

function tell(host: CommandHost, id: string, outcome: Outcome) {
  host.emitter.emit("command", { id, ...outcome });
}

/**
 * Runs a built-in or host item, as a click on it would; also a hidden one. False if the id is unknown or the item
 * disabled now.
 */
export function run(
  host: CommandHost,
  id: string,
  argument?: RunArgument,
): boolean {
  const command = commandFor(host, id);
  if (!command) return false;
  try {
    const outcome = command(host, argument);
    if (outcome instanceof Promise)
      outcome.then(
        (done) => {
          tell(host, id, done);
        },
        (error: unknown) => {
          fail(host, id, error);
        },
      );
    else tell(host, id, outcome);
  } catch (error) {
    fail(host, id, error);
  }
  return true;
}

/** Ids the diagram doesn't have. */
export interface Unknown {
  unknown: string[];
}

interface Found {
  shapes: string[];
  edges: string[];
  unknown: string[];
}

function find(diagram: Diagram | undefined, ids: readonly string[]): Found {
  const shapes = new Set(diagram?.shapes.map(({ id }) => id));
  const edges = new Set(diagram?.edges.map(({ id }) => id));
  return {
    shapes: ids.filter((id) => shapes.has(id)),
    edges: ids.filter((id) => edges.has(id)),
    unknown: ids.filter((id) => !shapes.has(id) && !edges.has(id)),
  };
}

/**
 * Selects these shapes, or this one edge; an edge among shapes is left out, as an edge is only selected alone.
 * An empty list clears the selection. Unknown ids are left out and reported; with only unknown ones nothing changes.
 */
export function select(host: CommandHost, ids: readonly string[]): Unknown {
  const found = find(host.session.state().diagram, ids);
  const [edge] = found.edges;
  if (ids.length === 0) host.session.select(undefined);
  else if (found.shapes.length > 0)
    host.session.select({ kind: "shapes", ids: found.shapes });
  else if (edge !== undefined) host.session.select({ kind: "edge", id: edge });
  return { unknown: found.unknown };
}

/** As in `fitView`: space kept around what is shown. */
const MARGIN = 24;

/** Puts the middle of these elements in the middle of the pane; zooms out only if they don't fit. */
export function centreOn(host: CommandHost, ids: readonly string[]): Unknown {
  const { diagram } = host.session.state();
  const found = find(diagram, ids);
  if (!diagram || found.unknown.length === ids.length)
    return { unknown: found.unknown };
  const part = {
    shapes: diagram.shapes.filter(({ id }) => found.shapes.includes(id)),
    edges: diagram.edges.filter(({ id }) => found.edges.includes(id)),
  };
  const { x, y, w, h } = contentBounds(part);
  const pane = host.pane();
  const room = (available: number, needed: number) =>
    Math.max(1, available - 2 * MARGIN) / Math.max(1, needed);
  const scale = Math.min(
    host.viewport().scale,
    room(pane.w, w),
    room(pane.h, h),
  );
  host.setViewport({
    scale,
    tx: pane.w / 2 - (x + w / 2) * scale,
    ty: pane.h / 2 - (y + h / 2) * scale,
  });
  return { unknown: found.unknown };
}
