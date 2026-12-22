# Tasks 0007 · Layout Nodes button

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.

- [x] T1 · Rounded bends: `bendRadius` on the canvas, in the SVG and in the draw.io copy; dropped by new routes from `edge-layouter` — covers AC-6 — read: "Bends" — check: `npx vitest run bends`
- [x] T2 · Graph types, blocks and ports, and the way back to a diagram with clipped ends, against a stub layouter — covers AC-7, AC-11 — read: "Graph", "Blocks and ports" — check: `npx vitest run lay-out-nodes`
- [x] T3 · `elkLayouter()` with the prototype's spacing, labels and directions; second entry point and optional peer — covers AC-2, AC-3, AC-5, AC-12 — read: "Graph", "Architecture impact" — check: `npx vitest run elk`
- [x] T4 · Frames and containers re-laid out, and the four combinations with grids — covers AC-7, AC-8, AC-10, AC-11 — read: "Blocks and ports" — check: `npx vitest run lay-out-nodes`
- [x] T5 · Grid re-layout with the order of the bars — covers AC-9 — read: "Grid re-layout" — check: `npx vitest run grid-order`
- [x] T6 · Items, options and command in the controller: opt-in, one undo step, fit, failure, dropped results — covers AC-5, AC-13, AC-14, AC-15 — read: "Items", "Command" — check: `npx vitest run controller layout-nodes-items`
- [x] T7 · The grouped menu in the toolbar and the submenus in the menu bar — covers AC-4, AC-15, AC-17 — read: "Items" — check: `npx vitest run layout-nodes-items chrome`
- [x] T8 · [layout-tester] The button and the failure message — covers AC-1, AC-14 — read: "Components and files" — check: `npx vitest run apps/layout-tester`
- [x] T9 · End-to-end tests: place in the toolbar, keyboard, undo, fitted view, speed and repeatability — covers AC-1, AC-13, AC-16, AC-17 — read: "Verification map" — check: `npm run e2e -w apps/layout-tester -- layout-nodes`
- [x] T10 · README of the library, `architecture.md`, `components.json`, release check without elkjs, size check — covers AC-15, AC-18 — read: "Architecture impact" — check: `npm run check:size -w libs/diagram-editor`, `npm run check:release`, `pre-commit run --all-files`
