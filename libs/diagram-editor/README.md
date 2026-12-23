# @diagram-layout/diagram-editor

Draws a neutral diagram in a web page and lets the user edit its layout: move shapes, resize frames, move labels and edge ends, undo and redo, zoom and pan. It comes with a ready toolbar or menu bar, a context menu and keyboard shortcuts; the host page decides which built-in items appear and adds its own. It edits the layout only: it does not add or delete shapes and edges, nor change their texts.

Licence Apache-2.0. Parts of the code are adapted from the ontology diagram editor of OntologyTools (commit `9c1f0ad`); each such file names its origin. The model is described in [ADR-1001](https://github.com/belaboros/DiagramLayout/blob/main/docs/architecture/adr/1001-neutral-diagram-model-with-resolved-looks.md).

## Install

```sh
npm install @diagram-layout/diagram-editor preact
```

It is an ES module with type definitions and needs no build step of its own. [Preact](https://preactjs.com) (`>=11.2.0 <12`) is a peer dependency, so the page and the editor share one copy; [@diagram-layout/edge-layouter](https://www.npmjs.com/package/@diagram-layout/edge-layouter) comes with it, always at the same version. Versions stay below 1.0.0 for now: a change that breaks hosts raises the minor version (0.1 → 0.2) and is named in the release notes, so `~0.1.0` is a safe range.

## Embed it

The editor fills the element it is put in, so give that element a size. A diagram is plain data: shapes with their box, outline, look and text lines, and edges with their points and look (the `Diagram` type).

In a page that uses no framework, or another one than Preact, call `mount`. It returns a handle for the commands and events below, and `destroy()` removes everything the editor added to the page.

```ts
import { mount, type Diagram } from "@diagram-layout/diagram-editor";

const font = { family: "sans-serif", size: 13 };
const look = { fill: "#eef0f3", stroke: "#8a94a3", strokeWidth: 1.5 };
const diagram: Diagram = {
  shapes: [
    { id: "a", role: "shape", x: 40, y: 40, w: 120, h: 60, outline: { kind: "rect", radius: 6 }, look, lines: [{ text: "A", font, color: "#1b2330" }], textAt: "middle" },
    { id: "b", role: "shape", x: 300, y: 40, w: 120, h: 60, outline: { kind: "ellipse" }, look, lines: [{ text: "B", font, color: "#1b2330" }], textAt: "middle" },
  ],
  edges: [
    { id: "a-b", source: "a", target: "b", points: [[160, 70], [300, 70]], look: { stroke: "#5b6575", strokeWidth: 1.5, start: "none", end: "triangle" } },
  ],
};

const element = document.getElementById("editor");
if (element) {
  const editor = mount(element, {
    diagram,
    chrome: "menubar",
    hide: ["copy"],
    svgFileName: "diagram",
    items: [
      { id: "save", kind: "button", label: "Save…", menu: "file", shortcut: "Mod+S", action: () => {
        console.log(JSON.stringify(editor.diagram()));
        editor.markSaved();
      } },
      { id: "file-name", kind: "status", label: "diagram.json" },
    ],
  });
  editor.on("change", ({ saved }) => {
    document.title = saved ? "diagram.json" : "diagram.json •";
  });
}
```

A Preact page makes the handle with `createEditor` and renders `<Editor>`; the handle has the same commands and events, without `destroy()`.

```tsx
import { Editor, createEditor, type Diagram } from "@diagram-layout/diagram-editor";
import { render } from "preact";

declare const diagram: Diagram;

const editor = createEditor({ diagram, items: [{ id: "open", kind: "button", label: "Open…", place: "start" }] });
editor.on("selection", ({ ids }) => {
  console.log("selected", ids);
});

const element = document.getElementById("editor");
if (element) render(<Editor editor={editor} />, element);
```

## Options

`mount(element, options)`, `createEditor(options)` and `setOptions(options)` take the same options. `setOptions` changes only the options it is given and keeps the editor, its history and its view.

| Option | What it does |
|--------|--------------|
| `diagram` | The diagram to show, fitted into the pane, with a new history; it counts as saved |
| `chrome` | `"toolbar"` (the default), `"menubar"` or `"none"`; never both bars at once |
| `hide` | Ids of built-in items or built-in menus to leave out everywhere: bar, menus, context menu and shortcut |
| `items` | The host's own items (below) |
| `menus` | The host's own menus in menu-bar mode: `{ id, label, place? }`; they come before the built-in ones unless placed |
| `contextMenu` | Host items for the context menus: `{ shape?, edge?, canvas? }` |
| `grid` | Whether the grid lines are drawn; left out, they are. Shapes snap to the grid either way |
| `algorithm` | The id of the edge layout algorithm of Layout Edges, for example `orthogonal`; left out, the first one |
| `svgFileName` | The name of the file Export SVG downloads; left out, `diagram.svg`. `.svg` is added when the name doesn't end in it |
| `nodeLayouter` | Turns on Layout Nodes and places its nodes; left out, there is no such item. See [Layout Nodes](#layout-nodes) |

## Built-in items

| Id | Label | Toolbar | Menu | Shortcut |
|----|-------|---------|------|----------|
| `layout` | Layout Edges, with "Choose the algorithm" | yes | Layout | |
| `undo` | Undo | yes | Edit | Mod+Z |
| `redo` | Redo | yes | Edit | Mod+Shift+Z |
| `select-all` | Select all | no | Edit, canvas context menu | Mod+A |
| `copy` | Copy for Draw.io (the selection, or everything) | yes | Edit, shape and edge context menu | |
| `export-svg` | Export SVG (downloads the whole diagram, as it looks, as an SVG file) | yes | File | |
| `fit` | Fit | yes | View, canvas context menu | |
| `zoom-in`, `zoom-out` | Zoom in "+", Zoom out "−" | yes | View | |
| `grid` | Grid (shows or hides the grid lines) | yes | View, checked when shown | Mod+Shift+G |

The toolbar order is Layout, Undo, Redo, Fit, −, +, Grid, Copy for Draw.io, Export SVG. The built-in menus are `file`, `edit`, `view` and `layout`, in this order; hiding a menu hides the menu, not the shortcuts of its items. Undo and Redo are disabled when there is nothing to undo or redo; Layout, Fit, zoom and Copy are disabled while no diagram is open; Export SVG is disabled while the diagram has no shapes.

Export SVG frames the picture by the diagram's content plus 20 units on every side, at one unit per pixel, whatever the zoom; it leaves out the grid, the background and the selection, and changes nothing in the editor. `toSvg(diagram)` gives the same text without the item.

The ids `file` and `export-svg` are taken by built-ins, so a host menu or item can't use them. To add your own entries to the File menu, give your items `menu: "file"`; they come after Export SVG unless placed. To put Export SVG into a menu of your own, hide the built-in one (`hide: ["file"]`) and run `editor.run("export-svg")` from your item.

## Layout Nodes

"Layout Nodes" arranges the shapes in layers and gives the edges right-angled routes. It is only there if you pass a `nodeLayouter`. The one for [ELK](https://www.npmjs.com/package/elkjs) comes with this package but needs elkjs, which you install yourself (EPL-2.0 or GPL-3.0-or-later, about 1.6 MB, loaded when the first layout runs):

```sh
npm install elkjs@0.12.2
```

```js
import { createEditor } from "@diagram-layout/diagram-editor";
import { elkLayouter } from "@diagram-layout/diagram-editor/elk";

const editor = createEditor({ diagram, nodeLayouter: elkLayouter() });
```

It adds these items, whose ids are then taken. In the toolbar they come before Layout Edges, the options in the list of "▾"; in the menu bar they are in the Layout menu. `run(id, value)` chooses an option, and `run("layout-nodes")` lays out.

| Id | Item | Values (the first is the default) |
|----|------|-----------------------------------|
| `layout-nodes` | Layout Nodes | |
| `layout-nodes-direction` | Direction | `auto` (right in a pane more than 1.7 times as wide as high, else down), `down`, `right`, `up`, `left` |
| `layout-nodes-edges` | Edges: the bends of the right-angled routes | `rounded`, `sharp` |
| `layout-nodes-frames` | Frame content, also of containers | `keep`, `relayout` |
| `layout-nodes-grids` | Grid content; `relayout` may change the order of the bars | `keep`, `relayout` |

A layout is one undo step. If it fails, the diagram stays as it is and an `error` event tells why. If the diagram changed in the meantime, the result is dropped and the `command` event has `ok: false`. Rounded bends are the `bendRadius` in the look of an edge. Afterwards "Orthogonal" is the chosen algorithm of Layout Edges, so edges stay right-angled when a shape is moved; it has rounded or sharp bends as chosen here. You can also pass your own function of the type `NodeLayouter`.

## Host items

An item is `{ id, kind, label, … }`. Its `label` is its accessible name and its text, unless it has an `icon` (a short text such as "+"). Every text is shown as plain text, never as HTML. An id that is already used, by a built-in or another host item, throws an error that names it.

| Kind | Shown as | `action` gets |
|------|----------|---------------|
| `button` | A button | `{}`, or the shape, edge or point of a context menu |
| `toggle` | A button that shows `pressed` | `{}` |
| `dropdown` | A button with a list of `choices` (`{ value, label }`) | `{ value }` of the chosen one |
| `picker` | A list that shows its current `value`; a submenu in menu-bar mode | `{ value }` of the chosen one |
| `status` | Text at the end of the bar | (no action) |

More fields: `tooltip`, `disabled`, `shortcut`, `className` (added to the item's element), `menu` (the id of the menu it goes into in menu-bar mode; left out, it goes into the bar itself) and `place`: `"start"`, `"end"` (the default), `{ before: id }` or `{ after: id }`. An item placed next to an unknown or hidden id goes to the end, with a warning in the console. To change an item, for example its label, `pressed`, `disabled` or `value`, give the changed `items` to `setOptions`.

## Keyboard shortcuts

A shortcut is written once for both systems, such as `"Mod+Shift+S"`: `Mod` is Cmd on macOS and Ctrl elsewhere. Tooltips and menus show it in the platform's form, "⌘⇧S" or "Ctrl+Shift+S". Shortcuts work anywhere on the page, except while the focus is in a text field; with several editors on a page they go to the one the user last clicked or focused in. A host item's shortcut wins over a built-in one with the same keys. A disabled or hidden item's shortcut does nothing, and the browser keeps the key. Some browsers keep a few keys for themselves; the item then still works by click.

## Context menu

A right click without moving opens it; a right drag still pans. On a shape or edge it selects it first and shows Copy for Draw.io and the host's `shape` or `edge` items, whose action gets `{ id }`. On the empty canvas it shows Select all, Fit and the host's `canvas` items, whose action gets `{ point }` in diagram units. Escape or a click elsewhere closes it.

## Commands

| Command | What it does |
|---------|--------------|
| `setOptions(options)` | Changes some options (above) |
| `open(diagram)` | Shows another diagram, fitted, with a new history; it counts as saved |
| `diagram()` | The current diagram, or undefined |
| `selection()` | The ids of the selected shapes, or of the selected edge |
| `select(ids)` | Selects these shapes, or one edge; returns `{ unknown }`, the ids it did not find |
| `centreOn(ids)` | Puts the middle of these elements in the middle of the pane, at the same zoom if they fit; returns `{ unknown }` |
| `run(id, argument?)` | Runs a built-in or host item as a click would: an algorithm id for `layout`, `true` or `false` for `grid`, a value for a picker. Returns false if the id is unknown or the item disabled |
| `markSaved()` | Marks the current diagram as saved; `change` events compare with it |
| `on(event, listener)` | Subscribes to an event; returns a function that unsubscribes |
| `destroy()` | `mount` only: removes the editor and its listeners; the element is left empty |

`state`, `subscribe`, `session`, `setViewport` and `setPane` are what `<Editor>` uses to draw; a host doesn't need them.

## Events

| Event | When | Detail |
|-------|------|--------|
| `change` | After each edit, also on undo and redo; not on `open` | `{ diagram, saved }`; `saved` is true when the diagram is the one marked saved |
| `selection` | The selection changed | `{ ids }` |
| `view` | Pan, zoom or the grid changed | `{ viewport, grid }` |
| `command` | A built-in or host item ran | `{ id, ok, detail?, svg? }`; for `copy`, `detail` is `{ shapes, edges }`, or `{ refused: "empty" \| "edge-alone" }` with `ok: false`; for `export-svg`, `svg` is `{ text, fileName }`, the file it downloaded, so the host can also save it its own way |
| `error` | A host action or a built-in threw | `{ id, error }`; with no `error` listener it goes to `reportError` |

## Styles

The editor's stylesheet lives inside its own root element `.de-editor` and touches nothing outside it. A host restyles it with CSS custom properties set anywhere above the editor, for example on `:root`:

```css
:root {
  --de-toolbar-bg: #0f172a;
  --de-text: #e2e8f0;
  --de-grid-minor: #1e293b;
}
```

| Part | Properties |
|------|------------|
| Text and font | `--de-font`, `--de-text`, `--de-muted`, `--de-disabled` |
| Toolbar and menu bar | `--de-toolbar-bg`, `--de-toolbar-border`, `--de-gap`, `--de-padding` |
| Buttons | `--de-button-bg`, `--de-button-border`, `--de-hover`, `--de-pressed-border`, `--de-focus`, `--de-radius` |
| Menus | `--de-menu-bg`, `--de-menu-border`, `--de-menu-shadow` |
| Canvas | `--de-canvas-bg`, `--de-grid-minor`, `--de-grid-major`, `--de-selection`, `--de-handle-fill`, `--de-rubberband`, `--de-guide` |

The classes `.de-editor` (the root, a flex column), `.de-toolbar` or `.de-menubar` (the bar) and `.de-pane` (the canvas) stay stable, for a host that places them in its own layout. Colours, dashes and fonts of a diagram go into the SVG as they are: a host that reads them from a file has to check them first.

## Mouse and keys

| Action | Effect |
|--------|--------|
| Click, Shift or Cmd/Ctrl + click | Select one shape or edge; add or remove a shape |
| Drag on the canvas | Select the shapes in the rectangle |
| Drag a shape | Move the selection; it snaps to the grid and to other shapes (Alt: no snapping, Shift: one direction) |
| Drag an end of the selected edge | Move it along the outline of its shape; it snaps to the middle and quarter points (Alt: no snapping) |
| Drag a label, or a handle of a frame or grid | Move the label; resize |
| Escape | Cancel the drag, else select nothing |
| Arrow keys, with Shift | Move the selection by 1 or 10 units |
| Tab, arrow keys, Enter, Escape | Reach and use the toolbar or menu bar |
| Right or middle button, or Space, and drag; trackpad | Pan |
| Wheel, Cmd/Ctrl + wheel, pinch | Zoom (in Safari, a plain wheel pans) |

## Your own user interface

With `chrome: "none"` the editor shows only the canvas and the context menu. For a user interface of your own, the building blocks stay exported: the canvas component `DiagramEditor`, `createSession` (diagram, selection and undo history), `layOutAll`, `fitView`, `zoomAt` with `ZOOM_FACTOR`, `toDrawio`, `toSvg`, `createMeasurer` (the width of texts) and the edits `moveShapes`, `moveEnd`, `moveLabel`, `resizeFrame` and `arrangeGrid`. Pass the `Routing` also to `moveEnd`, so that a right-angled algorithm routes the edge again; without it, only the end moves.

For Layout Nodes in your own toolbar, call `layOutNodes(diagram, { layouter, options, routing })`. It returns a promise of the new diagram and changes nothing itself. `options` is a `NodeLayoutOptions` with a definite direction: start from `DEFAULT_NODE_LAYOUT`, and turn "auto" into a direction with `layoutDirection(direction, paneSize)`. `NODE_LAYOUT_CHOICES` has the labels and values of the four options for a menu, and `BEND_RADIUS` is the radius of rounded bends. If your page runs ELK already, for example in a Web Worker, pass it on: `elkLayouter({ elk })` then loads no second one.

## Work on it

This is a library of the [DiagramLayout](https://github.com/belaboros/DiagramLayout) monorepo (ADR-0010, ADR-0015). Inside the repo, its users may import only the entry points listed in `public` for it in the root `components.json`, and must list `diagram-editor` in their `mayDependOn`; a breaking change of a public entry point needs a root ADR. The host API is [ADR-1009](https://github.com/belaboros/DiagramLayout/blob/main/docs/architecture/adr/1009-editor-host-api-on-a-framework-neutral-controller.md), packaging and releases are ADR-1007 and ADR-1008.

| Need | Command, from the repo root |
|------|-----------------------------|
| Tests | `npx vitest run libs/diagram-editor` |
| End-to-end tests in Chromium and WebKit | `npm run e2e -w libs/diagram-editor` |
| Size of the package (below 150 kB minified) | `npm run check:size -w libs/diagram-editor` |
| Both package files in a blank Preact host | `npm run check:release` |
