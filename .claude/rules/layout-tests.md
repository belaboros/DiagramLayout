---
paths:
  - "libs/edge-layouter/src/**"
  - "libs/edge-layouter/tests/**"
---

# Layout tests (ADR-1003)

`libs/edge-layouter/tests/layouts/` holds test diagrams (`diagrams/<diagram>.json`) and the layouts the user approved (`expected/<algorithm>/<diagram>.json`). `layouts.test.ts` compares them and names each diagram and edge that differs.

| Need | Command |
|------|---------|
| Compare | `npx vitest run layouts` |
| Draw old beside new (git-ignored page) | `npm run pictures -w libs/edge-layouter`, then open `tests/layouts/pictures.html` |
| Store approved layouts | `npm run approve -w libs/edge-layouter -- <diagram>...` |

- **A layout differs and you didn't mean it to:** fix the code.
- **The change is intended, or a diagram or algorithm is new:** draw the pictures, ask the user to look at them, and log the question and answer in the Q&A log of the idea behind the change. Run `approve` only after a yes, and only for the diagrams the user approved.
- Never edit files in `expected/` by hand, never write them from other code, and never use Vitest snapshots for layouts.
- A new diagram needs only its JSON file: `title`, `shapes`, `edges`, and `keep` for edges that stay as they are. General rules for all diagrams are in `tests/rules.ts`.
