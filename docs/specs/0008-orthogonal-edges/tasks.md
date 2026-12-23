# Tasks 0008 · Orthogonal option for Layout Edges

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.

- [x] T1 · Lines, costs and the search for one edge, with ends on every outline; not registered yet — covers AC-2, AC-3, AC-5 — read: "Finding a way" — check: `npx vitest run orthogonal`
- [x] T2 · Spreading of parallel stretches and ends, also beside fixed edges — covers AC-6 — read: "Spreading" — check: `npx vitest run orthogonal`
- [x] T3 · Loops, nested shapes, placed ends and re-routing — covers AC-2, AC-7, AC-9 — read: "Finding a way" — check: `npx vitest run orthogonal reroute`
- [x] T4 · Register `orthogonal` with `rightAngled`; limits on the ontologies — covers AC-1, AC-4 — read: "Comparison with libavoid-js", "Verification map" — check: `npx vitest run libs/edge-layouter`
- [x] T5 · Speed for laying out and dragging, and repeatability — covers AC-13 — read: "Risks and mitigations" — check: `npx vitest run speed`
- [x] T6 · Pictures of all test diagrams, approved by the user — covers AC-14 — check: `npm run pictures -w libs/edge-layouter`, `npx vitest run layouts`
- [x] T7 · [diagram-editor] Rounded bends, and moving shapes and ends — covers AC-8, AC-9, AC-10, AC-12 — read: "Bends in the editor", "Moving an end" — check: `npx vitest run bends move lay-out-all`
- [x] T8 · [diagram-editor] The choice after "Layout Nodes" — covers AC-11 — read: "After Layout Nodes" — check: `npx vitest run layout-nodes`
- [x] T9 · [layout-tester] Menu, end-to-end tests, READMEs, `architecture.md`, size and package checks — covers AC-1, AC-9, AC-11, AC-15 — read: "Verification map" — check: `npm run e2e -w apps/layout-tester`, `npm run check:size -w libs/diagram-editor`, `npm run check:package -w libs/edge-layouter`, `pre-commit run --all-files`

Follow-ups of the independent review (2026-12-22):

- [x] T10 · Speed where shapes are apart: fewer lines in large diagrams, and the speed test the plan names — covers AC-13 — check: `npx vitest run speed`
- [x] T11 · Edges between shapes that hardly face each other stay apart — covers AC-6 — check: `npx vitest run orthogonal`
- [x] T12 · No route through its own shapes where these overlap in odd ways, and no loop with both ends in one place — covers AC-2, AC-10 — check: `npx vitest run orthogonal move-end`
