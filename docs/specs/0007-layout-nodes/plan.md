# Plan 0007 · Layout Nodes button

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
The host passes a `nodeLayouter` function to `createEditor`, and that turns the button on ([ADR-1013](../../architecture/adr/1013-lay-out-nodes-through-a-function-the-host-passes.md)). A new folder `src/node-layout/` in `diagram-editor` turns the diagram into a plain nested graph, calls the function, and turns the answer into a new diagram. The ELK function is in `src/elk/`, behind the entry point `@diagram-layout/diagram-editor/elk`.

What ELK can do was tried with elkjs 0.12.2 on small graphs: fixed ports on a block, ELK choosing the order of ports on one side, nested frames with edges across their borders, an edge between a frame and its own member, loops and labels all work in the directions tried (down and right).

## Alternatives considered
- See ADR-1013 for where ELK lives.
- **ELK with fixed positions inside a frame:** its layered algorithm can't keep places of children, so an unchanged frame is a block with ports.
- **Rounded bends as curves in the route:** every hit test, drag and label works on straight stretches. The radius is part of the look instead, and only drawing uses it.
- **An order for bars from the average place of their neighbours:** ELK's own port ordering does this and accounts for the routes.

## Components and files
All paths are in `libs/diagram-editor/` unless they start with `apps/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/node-layout/types.ts` | new | The plain graph, its answer, `NodeLayouter`, the options and their defaults |
| `src/node-layout/blocks.ts` | new | Which shapes are laid out, and which move as part of a block |
| `src/node-layout/ports.ts` | new | Where edges to something inside a block attach |
| `src/view/measure-text.ts` | moved from the tester | `createMeasurer()`, also a public export |
| `src/node-layout/to-graph.ts` | new | The graph of a diagram, with ports and frame padding |
| `src/node-layout/from-graph.ts` | new | The diagram with the new places, routes and label offsets |
| `src/node-layout/clip.ts` | new | Extends the last stretch from the box to the outline, along its own direction |
| `src/node-layout/grid-order.ts` | new | The order of the bars, and counting crossings |
| `src/node-layout/lay-out-nodes.ts` | new | The runs of the layouter, put together |
| `src/elk/index.ts` | new | `elkLayouter()`: ELK options, conversion, text measuring, loading elkjs |
| `src/model/diagram.ts` | changed | `EdgeLook.bendRadius?` |
| `src/view/drawn.ts`, `src/view/edge.tsx`, `src/svg/to-svg.ts`, `src/drawio/styles.ts` | changed | Rounded bends |
| `src/edits/routes.ts` | changed | A route from `edge-layouter` drops the bend radius |
| `src/items/*`, `src/chrome/item.tsx`, `menu.tsx`, `menu-bar.tsx` | changed | The items, the grouped menu that stays open, the submenus |
| `src/controller/create-editor.ts`, `commands.ts` | changed | The option, the choices, the command |
| `src/index.ts`, `package.json`, `README.md`, `tests/package/*` | changed | Types, second entry, optional peer, checks |
| `apps/layout-tester/src/app-shell/use-tester.ts`, `copy.ts` | changed | Passes `elkLayouter()`, the failure message |

## Data and interfaces

### Graph
- A node has an id, a size, and either children with padding and a smallest size, or ports. A port has a side and either a fixed place or none, which lets the layouter choose the order on that side. An edge goes between nodes or ports and may have label lines. The answer has a box per node, points per edge, label centres and port places, all in absolute coordinates.
- Padding of a frame comes from `FrameSizes`. A container uses its present margins around its members, at least 0.

### Blocks and ports
- A frame, container or grid whose content doesn't change is one block. An edge with both ends in the same block, the block itself included, moves with it.
- An edge to a member of a block goes through a fixed port at the middle of the member, on the side the direction asks for: outgoing on the side the layers run to, incoming on the opposite one. If another member is in the way there, it is the nearest side with a free way; otherwise the lines to members in a row would all run through each other. The stretch from the port to the member is added afterwards.
- Ports of a column are at the bottom of the grid and ports of a row at its right, so that edges don't cross the names and headings at the top and left.

### Grid re-layout
Run 1 leaves the order of the ports free. Run 2 has the grid at its smallest size with the bars in that order; run 3 has them in the present order. The result with fewer crossings between edges to bars wins; on a tie, the present order. Without grids to re-lay there is one run.

### Items
- `layout-nodes` is a split button. `layout-nodes-direction`, `-edges`, `-frames` and `-grids` are its options: `run(id, value)` sets one, without a layout.
- In the toolbar the options are groups of radio entries in one menu, which stays open after a choice. In the menu bar they are submenus of Layout.
- Without `nodeLayouter` none of these ids exists, is reserved or can be run.

### Command
The diagram at the start is remembered. If another one is shown when the answer arrives, the command ends with `ok: false` and changes nothing. Otherwise the result is one `session.edit`, then the view is fitted. A second press while a layout runs is ignored. A rejected promise becomes an `error` event, as for the other items.

### Bends
Radius 8, at most half of each neighbouring stretch. For draw.io `rounded=1;arcSize=16`, as draw.io uses half of `arcSize` as the radius. New routes have `hasRoutedCorners`, so moving a shape routes them again, as the spec says.

## Architecture impact
- **System level:** no new unit and no new edge between units. `diagram-editor` gets a second public file, `src/elk/index.ts`. `architecture.md` names elkjs.
- **App level:** no new component; `app-shell` uses the new entry point.
- **ADRs:** root ADR-1013.
- **Environment variables, datasets, languages:** none.

## Verification map
Unit tests are in `libs/diagram-editor/tests/`; "e2e" is Playwright in Chromium and WebKit.

| Acceptance criterion | How it is verified |
|----------------------|--------------------|
| AC-1 | `apps/layout-tester/tests/app-shell/app.test.tsx`; e2e `layout-nodes.spec.ts` |
| AC-2, AC-3, AC-5 | `elk.test.ts` with the real ELK; Automatic in `controller-commands.test.ts` |
| AC-4 | `layout-nodes-items.test.tsx` |
| AC-6 | `bends.test.ts` (canvas path, SVG, draw.io) |
| AC-7, AC-8, AC-10, AC-11 | `lay-out-nodes.test.ts` with the real ELK |
| AC-9 | `grid-order.test.ts` with the real ELK |
| AC-12 | `elk.test.ts`: label boxes against shapes and each other |
| AC-13, AC-14 | `controller-commands.test.ts` with a stub layouter; e2e for the fitted view |
| AC-15 | the existing item and menu tests, unchanged; `layout-nodes-items.test.tsx`; `check:release` finds no elkjs in the blank host |
| AC-16 | e2e `layout-nodes.spec.ts` on a generated diagram |
| AC-17 | e2e `layout-nodes.spec.ts` with the keyboard only |
| AC-18 | `npm run check:size -w libs/diagram-editor` |

## Risks and mitigations
- **ELK blocks the page while it works** → the limit of AC-16; a Web Worker can come later behind the same function.
- **ELK fails on an unusual nesting** → the diagram stays as it is and the message names the reason (FR-14).
- **The two orders of bars that are tried may both miss the best one** → never more crossings than in the present order; trying every order would need one ELK run each.
- **Text measured without a canvas** differs → an estimate from the font size, as the tester already does.

## Out of scope for this plan
- A release, a Web Worker, and an edge algorithm that keeps right angles after a move.
