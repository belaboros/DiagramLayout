// One editor's state, commands and events, without any DOM (ADR-1009): the session, the view, the pane size, the
// grid, the algorithm and the saved marker. `<Editor>` draws it; `mount` hands it to the host as its handle.
import { listAlgorithms } from "@diagram-layout/edge-layouter";
import {
  resolveItems,
  type ItemState,
  type ResolvedItems,
} from "../items/resolve.ts";
import type { ItemOptions } from "../items/types.ts";
import type { Routing } from "../edits/routing.ts";
import type { Diagram, Size } from "../model/diagram.ts";
import {
  DEFAULT_NODE_LAYOUT,
  type NodeLayoutOptions,
} from "../node-layout/types.ts";
import {
  createSession,
  type Selection,
  type Session,
  type SessionState,
} from "../session/session.ts";
import { fitView, type Viewport } from "../view/viewport.ts";
import {
  centreOn,
  run,
  select,
  type CommandHost,
  type RunArgument,
  type Unknown,
} from "./commands.ts";
import {
  createEmitter,
  type Emitter,
  type EventName,
  type Listener,
} from "./events.ts";

export interface EditorOptions extends ItemOptions {
  /** Opened at the start, or when given to `setOptions`; it counts as saved. */
  diagram?: Diagram;
  /** Whether the grid lines are drawn; left out, they are. */
  grid?: boolean;
  /** The id of the algorithm Layout Edges uses; left out, the first registered one. */
  algorithm?: string;
  /** The name of the file Export SVG downloads; left out, `diagram.svg`. `.svg` is added if it is missing. */
  svgFileName?: string;
}

/** What `<Editor>` draws. The same object until something changes. */
export interface EditorState {
  session: SessionState;
  viewport: Viewport;
  grid: boolean;
  algorithm: string;
  /** How edges are routed when shapes or ends move. */
  routing: Routing;
  items: ResolvedItems;
  options: EditorOptions;
}

export interface Editor {
  /** Changes some options; the others stay. Throws, and changes nothing, if an id is used twice. */
  setOptions: (options: EditorOptions) => void;
  /** Shows another diagram, fitted, with a new history; it counts as saved. */
  open: (diagram: Diagram) => void;
  diagram: () => Diagram | undefined;
  /** The ids of the selected shapes, or of the selected edge. */
  selection: () => readonly string[];
  /** Selects shapes by id, or one edge; unknown ids are left out and reported. */
  select: (ids: readonly string[]) => Unknown;
  /** Puts the middle of the elements in the middle of the pane, at the same zoom if they fit. */
  centreOn: (ids: readonly string[]) => Unknown;
  /**
   * Runs a built-in or host item as a click would (an algorithm for `layout`, true or false for `grid`, a value for
   * a picker). False if the id is unknown or the item disabled now.
   */
  run: (id: string, argument?: RunArgument) => boolean;
  /** Marks the current diagram as saved: `change` events compare with it. */
  markSaved: () => void;
  on: <E extends EventName>(name: E, listener: Listener<E>) => () => void;
  /** For `<Editor>`: the state, and a call after each change of it. */
  state: () => EditorState;
  subscribe: (listener: () => void) => () => void;
  /** For `<Editor>`: the canvas edits and selects through the session. */
  session: Session;
  setViewport: (viewport: Viewport) => void;
  /** For `<Editor>`: the size of the pane, which Fit and the zoom buttons use. */
  setPane: (size: Size) => void;
}

const idsOf = (selection: Selection): readonly string[] => {
  if (!selection) return [];
  return selection.kind === "shapes" ? selection.ids : [selection.id];
};

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

const algorithmChoices = () =>
  listAlgorithms().map(({ id, name }) => ({ value: id, label: name }));

function itemStateFor(core: Core): ItemState {
  const { grid, algorithm, nodeLayout } = core;
  const session = core.session.state();
  return {
    hasDiagram: session.diagram !== undefined,
    hasShapes: (session.diagram?.shapes.length ?? 0) > 0,
    canUndo: session.canUndo,
    canRedo: session.canRedo,
    grid,
    algorithm,
    algorithms: algorithmChoices(),
    nodeLayout,
  };
}

/** Bends are as sharp as those of Layout Nodes (spec 0008, FR-7). */
const routingOf = ({ algorithm, nodeLayout }: Core): Routing => ({
  algorithm,
  sharpBends: nodeLayout.edges === "sharp",
});

const hasSize = ({ w, h }: Size) => w > 0 && h > 0;

/** The mutable part of an editor, shared by its functions. */
interface Core {
  session: Session;
  emitter: Emitter;
  listeners: Set<() => void>;
  options: EditorOptions;
  viewport: Viewport;
  pane: Size;
  grid: boolean;
  algorithm: string;
  /** The chosen options of Layout Nodes. */
  nodeLayout: NodeLayoutOptions;
  isLayingOut: boolean;
  saved: Diagram | undefined;
  /** A diagram was opened while the pane had no size yet. */
  fitPending: boolean;
  /** While a diagram is opened: that is no change to tell. */
  opening: boolean;
  state: EditorState;
}

function stateOf(core: Core, options = core.options): EditorState {
  const { grid, algorithm, viewport } = core;
  const items = resolveItems(options, itemStateFor(core));
  return {
    session: core.session.state(),
    viewport,
    grid,
    algorithm,
    routing: routingOf(core),
    items,
    options,
  };
}

function refresh(core: Core) {
  core.state = stateOf(core);
  for (const listener of [...core.listeners]) listener();
}

const tellView = (core: Core) => {
  core.emitter.emit("view", { viewport: core.viewport, grid: core.grid });
};

function fit(core: Core) {
  const { diagram } = core.session.state();
  core.fitPending = !hasSize(core.pane);
  if (diagram && !core.fitPending) core.viewport = fitView(diagram, core.pane);
}

/** Tells the host each change of the diagram and the selection that the session makes. */
function watchSession(core: Core) {
  let last = core.session.state();
  core.session.subscribe(() => {
    const now = core.session.state();
    const { diagram } = now;
    if (!core.opening && diagram && diagram !== last.diagram)
      core.emitter.emit("change", { diagram, saved: diagram === core.saved });
    const ids = idsOf(now.selection);
    if (!sameIds(ids, idsOf(last.selection)))
      core.emitter.emit("selection", { ids });
    last = now;
    refresh(core);
  });
}

function open(core: Core, diagram: Diagram) {
  core.opening = true;
  core.saved = diagram;
  core.session.open(diagram);
  core.opening = false;
  fit(core);
  refresh(core);
  tellView(core);
}

function setViewport(core: Core, viewport: Viewport) {
  if (viewport === core.viewport) return;
  core.viewport = viewport;
  refresh(core);
  tellView(core);
}

function setGrid(core: Core, shown: boolean) {
  if (shown === core.grid) return;
  core.grid = shown;
  refresh(core);
  tellView(core);
}

function setOptions(core: Core, partial: EditorOptions) {
  const merged = { ...core.options, ...partial };
  stateOf(core, merged); // throws before anything changes
  core.options = merged;
  if (partial.algorithm !== undefined) core.algorithm = partial.algorithm;
  if (partial.grid !== undefined) setGrid(core, partial.grid);
  if (partial.diagram) open(core, partial.diagram);
  else refresh(core);
}

const commandHost = (core: Core): CommandHost => ({
  session: core.session,
  emitter: core.emitter,
  options: () => core.options,
  itemState: () => itemStateFor(core),
  routing: () => routingOf(core),
  viewport: () => core.viewport,
  pane: () => core.pane,
  setViewport: (viewport) => {
    setViewport(core, viewport);
  },
  setGrid: (shown) => {
    setGrid(core, shown);
  },
  setAlgorithm: (algorithm) => {
    core.algorithm = algorithm;
    refresh(core);
  },
  setNodeLayout: (options) => {
    core.nodeLayout = options;
    refresh(core);
  },
  layOutOnce: (work) => {
    if (core.isLayingOut) return undefined;
    core.isLayingOut = true;
    return work().finally(() => {
      core.isLayingOut = false;
    });
  },
});

export function createEditor(options: EditorOptions = {}): Editor {
  const core: Core = {
    session: createSession(options.diagram),
    emitter: createEmitter(),
    listeners: new Set(),
    options,
    viewport: { tx: 0, ty: 0, scale: 1 },
    pane: { w: 0, h: 0 },
    grid: options.grid ?? true,
    algorithm: options.algorithm ?? listAlgorithms()[0]?.id ?? "",
    nodeLayout: DEFAULT_NODE_LAYOUT,
    isLayingOut: false,
    saved: options.diagram,
    fitPending: options.diagram !== undefined,
    opening: false,
    state: undefined as unknown as EditorState,
  };
  core.state = stateOf(core);
  watchSession(core);
  return handleOf(core);
}

function handleOf(core: Core): Editor {
  const host = commandHost(core);
  return {
    setOptions: (partial) => {
      setOptions(core, partial);
    },
    open: (diagram) => {
      open(core, diagram);
    },
    diagram: () => core.session.state().diagram,
    selection: () => idsOf(core.session.state().selection),
    select: (ids) => select(host, ids),
    centreOn: (ids) => centreOn(host, ids),
    run: (id, argument) => run(host, id, argument),
    markSaved: () => {
      core.saved = core.session.state().diagram;
    },
    on: (name, listener) => core.emitter.on(name, listener),
    state: () => core.state,
    subscribe: (listener) => {
      core.listeners.add(listener);
      return () => {
        core.listeners.delete(listener);
      };
    },
    session: core.session,
    setViewport: host.setViewport,
    setPane: (size) => {
      core.pane = size;
      if (!core.fitPending) return;
      fit(core);
      refresh(core);
    },
  };
}
