# ADR-1009: Build the editor's chrome and host API on one framework-neutral controller per editor

- **Status:** accepted
- **Scope:** system (public interface of `diagram-editor`)
- **Date:** 2026-12-21
- **Related:** [spec 0003](../../specs/0003-reusable-diagram-editor/spec.md) (FR-7 to FR-24), idea 0003 Q7 to Q11, Q16, Q18, [ADR-1001](1001-neutral-diagram-model-with-resolved-looks.md)

## Context
Until now the editor was a stateless canvas: the host kept the session, the viewport and all buttons. Spec 0003 moves the toolbar, a menu bar, a context menu, shortcuts, commands, events and a theme into the library. Preact hosts and hosts with other frameworks must get the same behaviour, two editors on one page must not interfere, and the editor's styles must not leak into the host page.

## Decision
- **One controller per editor.** `createEditor(options)` returns a plain object that owns the session, the viewport, the grid, the algorithm, the saved marker and the host's items. It has the commands (`select`, `centreOn`, `run`, `open`, `markSaved`, `setOptions`) and events (`change`, `selection`, `view`, `command`, `error`). It imports no Preact.
- **Two thin entry points.** The Preact component `<Editor editor={…}/>` draws a controller; `mount(element, options)` creates one, renders `<Editor>` into the element and returns the controller with `destroy()`. The existing `DiagramEditor` canvas and the other exports stay.
- **Items as data.** Built-in and host items are plain objects with ids. A pure function merges them (hide, place, menus) into what is shown, so placement rules are unit-tested without a DOM.
- **Page-wide shortcuts through one shared listener.** One `keydown` listener on `document` for all editors routes each shortcut to the editor the user last pressed or focused in. It ignores editable targets and lets a host shortcut replace an equal built-in one. The listener goes when the last editor goes.
- **Styles scoped to the editor.** A `<style>` element inside each editor's root holds rules under the root's class, wrapped in `:where()` so that a host can override them. Every colour, font, spacing and border is a documented `--de-*` custom property with a default. No Shadow DOM.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| State in Preact hooks only, `mount` as a wrapper | Less code | Commands and events for non-Preact hosts reach into component state | Two sources of truth |
| A custom element with Shadow DOM | Full style isolation | Event retargeting breaks the gestures' `closest("svg")` and the text-field checks; Testing Library can't see inside | Too much rework of working code |
| A CSS file the host imports | Familiar | Hosts need a CSS loader; `destroy()` can't remove it | FR-1 "no build step" |
| One `keydown` listener per editor | Simple | Two editors both react to one key | Fails FR-24 |

## Consequences
- **Positive:** one behaviour for every host; the controller and the item merge are testable without a DOM.
- **Negative / trade-offs:** the library now holds state, unlike before. Its public API grows a lot, so 0.x minor bumps are likely. The style text is repeated in each editor on a page.
- **Follow-up:** root `components.json` responsibility of `diagram-editor`; the package README documents every id, kind, command, event and custom property.
