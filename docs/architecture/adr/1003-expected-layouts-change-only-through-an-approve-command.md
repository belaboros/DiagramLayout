# ADR-1003: Store expected layouts as files that only an approve command may change

- **Status:** accepted
- **Scope:** system (a rule for every layout algorithm and its tests)
- **Date:** 2026-12-17
- **Related:** [spec 0001](../../specs/0001-edge-layouter/spec.md) (FR-29 to FR-32, idea Q12)

## Context
Whether a layout looks right can't be decided by a program alone. The user wants to judge it from a picture, once, and from then on be told when it changes. The usual snapshot tests update their stored results with one flag of the test command (`vitest -u`), so a wrong result can be accepted by accident, by a person or by Claude.

## Decision
- Test diagrams and expected routes are JSON files in `libs/edge-layouter/tests/layouts/`, one expected file per diagram and algorithm.
- A normal test only compares (tolerance 0.01) and names the diagram and the edges that differ. It never writes. The built-in snapshot functions are not used for layouts.
- `npm run pictures` draws the stored and the new layout of every changed diagram side by side in one HTML page, which git ignores.
- `npm run approve -- <diagram>` is the only code that writes expected files, and only for the diagrams named. It is run after the user has approved the picture. The approval is recorded in the Q&A log of the idea that caused the change.
- General rules, such as "each end lies on its outline", are checked separately on all test diagrams and on random diagrams.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Vitest snapshots | Nothing to build | Updated with one flag, also by mistake | No approval step |
| Compare screenshots | Catches drawing errors too | Differ per machine and font; large files | A route is numbers; drawing is tested elsewhere |
| Only general rules | No files to keep | Doesn't notice a layout that is allowed but worse | Idea Q12 |

## Consequences
- **Positive:** every change of a known layout is seen and approved by the user; the diff in git shows which edges changed.
- **Negative / trade-offs:** a small tool to write and maintain; a deliberate change to an algorithm needs an approval round.
- **Follow-up:** commands in `.claude/rules/` for layout tests.
