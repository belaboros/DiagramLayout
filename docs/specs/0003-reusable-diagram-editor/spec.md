# Spec 0003 · Reusable diagram editor for applications in other repos

- **Status:** implemented
- **Scope:** system (libraries `diagram-editor` and `edge-layouter`, app `layout-tester`, repo tooling for releases)
- **Idea:** [0003-reusable-diagram-editor](../../ideas/0003-reusable-diagram-editor.md)
- **Last updated:** 2026-12-21

## Problem
The user builds several applications in other git repos that need to draw and edit diagrams, starting with OntologyTools' `ontology-diagram-editor`. The editor in `libs/diagram-editor` can only be used inside this repo: it has no build, it is marked `private`, and it depends on `edge-layouter`, which isn't published either. On top of that, everything around the canvas (the toolbar with Undo, Fit, Grid, Layout, Copy for Draw.io…) lives in `layout-tester`. Each host would have to build those controls again, and a host can't change or extend the editor without forking it (idea, "Added by the user later").

## Goals
- An application in another repo can install the editor from the public npm registry and show an editable diagram with a few lines of code.
- The editor comes with a ready toolbar or menu bar, and the host decides which built-in items appear and adds its own items, such as "Open…" and "Save…".
- The host can work with the editor: drive the selection and the view, be told about edits, extend the context menu, and restyle it.
- Releases are repeatable: pushing a version tag publishes both packages, checked and with provenance.

## Non-goals
- Adopting the library in OntologyTools. That is a spec in that repo (idea Q6). So are the features its own view has and this editor lacks: dragging segments, frame and grid panels, Export SVG, visibility levels.
- A React-specific component. Hosts that don't use Preact use the framework-neutral `mount` (idea Q11).
- Adding or deleting shapes and edges, or editing texts. The editor still only edits the layout.
- Showing a toolbar and a menu bar at the same time (idea Q8).
- Publishing to any registry other than npm, or publishing from a developer's computer (idea Q3, Q12).

## Users and scenarios
1. As the developer of a host application in another repo, I want to `npm install @diagram-layout/diagram-editor` and render a diagram, so that I don't have to copy code or build this repo.
2. As a host developer, I want to hide built-in items and add my own "Open…" and "Save…" items with their shortcuts, so that the editor fits my application's file handling.
3. As a host developer, I want to choose a toolbar or a menu bar with drop-down menus, so that the editor matches my application's layout.
4. As the OntologyTools developer, I want to select and centre an element when the user clicks its line in my source pane, and to be told about every edit, so that I can show "● unsaved" and save my own layout file.
5. As a host developer, I want to add items to the right-click menu of shapes, edges and the canvas, so that my application can offer actions on what was clicked.
6. As a host developer, I want to restyle the toolbar, menus and canvas with CSS variables, so that the editor matches my application's look.
7. As a host developer who does not use Preact, I want to mount the editor into a DOM element and control it through a handle, so that I can use it from any framework.
8. As the maintainer of this repo, I want pushing a version tag to publish both packages, so that a release is one deliberate step and always passes the gate first.
9. As an algorithm developer, I want `layout-tester` to keep working as today, so that the move of its toolbar into the library changes nothing for me.

## Functional requirements

### Packages and releases
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | **Public packages.** `@diagram-layout/edge-layouter` and `@diagram-layout/diagram-editor` are published to the public npm registry under the licence Apache-2.0 (idea Q3, Q17). Each package contains built JavaScript and type declarations, needs no build step from the host, and installs with a plain `npm install`. `diagram-editor` depends on the same version of `edge-layouter`. | must |
| FR-2 | **Preact as peer.** `diagram-editor` declares Preact as a peer dependency with a range that includes the Preact version used by OntologyTools (11.2.0) and the one used in this repo, so that the host and the editor share one copy of Preact. | must |
| FR-3 | **Lockstep versions from 0.x.** Both packages always carry the same version number, starting below 1.0.0. A change that breaks a host bumps the minor version and is named in the release notes (idea Q13). | must |
| FR-4 | **Release on tag.** Pushing a tag `vX.Y.Z` runs a GitHub workflow that runs the full quality gate, checks that the tag equals the version in both packages, builds both, and publishes both to npm with provenance through npm trusted publishing. No long-lived npm token is stored in the repo or its secrets. If any step before the publish job fails, neither package is published (idea Q12). npm can't publish two packages at once, so if the second publish fails, the first package is already on npm; re-running the workflow then publishes only the package that is still missing (idea Q25). Only exception: npm can't set up trusted publishing for a package that doesn't exist yet, so the very first release is one bootstrap run of the same workflow. That run uses a granular npm token that expires within a day, and the token is deleted afterwards (idea Q19). | must |
| FR-5 | **Release check without publishing.** A command available locally and in CI packs both packages and installs the packed files into a blank Preact host outside the workspace, then type-checks and renders it in a browser (idea Q6). | must |
| FR-6 | **Embedding guide.** The README of each package, as shown on npm, explains how to install and embed it, and lists the options, items and events of FR-7 to FR-24. | must |

### Entry points
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-7 | **Preact component.** Preact hosts render the editor as a component, as today; it now also includes the chosen toolbar or menu bar and the context menu (FR-10 to FR-20). | must |
| FR-8 | **Framework-neutral `mount`.** `mount(element, options)` shows the editor inside a given DOM element and returns a handle. Through the handle the host can change the options (items, chrome, theme, grid), open a diagram, read the current diagram and selection, call the commands of FR-21, subscribe to the events of FR-22, and `destroy()` the editor, which removes everything it added to the page and every listener it registered (idea Q11). | must |
| FR-9 | **Existing API kept.** `createSession`, `layOutAll`, `fitView`, `zoomAt`, `toDrawio` and the other current exports stay available, so that a host can still build its own UI (chrome "none", FR-10). | must |

### Toolbar and menu bar
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-10 | **Chrome choice.** The host chooses `toolbar`, `menu bar` or `none` (no built-in chrome). Left out, a toolbar is shown (idea, "Added by the user later"; Q8). | must |
| FR-11 | **Built-in items.** The library offers these items, each with a stable id: Undo, Redo, Select all, Copy for Draw.io, Fit, Zoom in, Zoom out, Grid (a toggle), and Lay out edges (with a drop-down of the algorithms registered in `edge-layouter`; the button lays out with the last chosen one) (idea Q10). They behave as the matching controls of `layout-tester` do today, including their enabled state (for example Undo is disabled when there is nothing to undo, Fit when no diagram is open). One deliberate change: Copy for Draw.io is disabled when no diagram is open (idea Q21). The toolbar shows them in this order: Lay out edges, Undo, Redo, Fit, Zoom out, Zoom in, Grid, Copy for Draw.io. Select all has no toolbar button; it is in the Edit menu, in the canvas context menu and on its shortcut (idea Q20). | must |
| FR-12 | **Hide built-ins.** The host can hide any built-in item, or a whole built-in menu, by id. A hidden item is not shown in the toolbar, menu bar or context menu, and its shortcut does nothing. | must |
| FR-13 | **Host items.** The host can add items of these kinds (idea Q7): **button** (label, optional icon, optional tooltip, enabled or disabled, action); **toggle** (like a button, plus pressed or not); **drop-down** (a button that opens a list of choices); **picker** (a select list with a current value, like OntologyTools' level picker); **status text** (read-only text, like "● unsaved" or a file name). When the host changes an item's label, state or value, the shown item changes with it. | must |
| FR-14 | **Placement.** The host places each of its items before or after a given item id, or at the start or end; in menu-bar mode, also into a given menu. Built-in items appear in the toolbar order of FR-11, or the menu order of FR-15, unless the host places its items between them. | must |
| FR-15 | **Menu bar.** In menu-bar mode the built-in menus are **Edit** (Undo, Redo, Select all, Copy for Draw.io), **View** (Fit, Zoom in, Zoom out, Grid) and **Layout** (one entry per algorithm, the current one marked) (idea Q14). The host can add whole menus, such as File, which by default come before the built-in menus, and add items to any menu, its own or built-in. Menus can hold separators. Each entry shows its shortcut. | must |
| FR-16 | **Kinds in menu bar.** In menu-bar mode a toggle shows as a checked entry, a drop-down or picker as a submenu with the current choice marked, and status text is shown at the end of the menu bar. | must |

### Keyboard shortcuts
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-17 | **Built-in shortcuts.** Undo Cmd/Ctrl+Z, Redo Cmd/Ctrl+Shift+Z, Select all Cmd/Ctrl+A, Grid Cmd/Ctrl+Shift+G, as today. The tooltip (toolbar) or the menu entry (menu bar, context menu) of each item names its shortcut. | must |
| FR-18 | **Host shortcuts.** Host buttons, toggles and menu entries can have a shortcut, written once for both systems (Cmd on macOS, Ctrl elsewhere). It is shown like a built-in one. | must |
| FR-19 | **Where shortcuts work.** Shortcuts, built-in and host, work anywhere on the host page, except while focus is in a text field, select list or other editable element. A host shortcut that equals a built-in one replaces it: only the host's action runs (idea Q16). A shortcut of a disabled or hidden item does nothing, and the browser's own action for the keys is not blocked. | must |

### Context menu
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-20 | **Context menu.** A right-click (or Ctrl+click on macOS) on a shape or edge selects it unless it is already selected, then opens a menu with **Copy for Draw.io** (the selection). On the empty canvas the menu has **Select all** and **Fit**. The host can hide these built-ins and add its own items, separately for shapes, edges and canvas; a host item's action is told what was clicked (the element's id, or the canvas point). Escape, a click elsewhere or choosing an item closes it (idea Q9, Q15). | must |

### Working with the host
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-21 | **Commands from the host.** The host can, at any time: select elements by id; centre the view on elements by id without changing the zoom unless they don't fit; open another diagram; and run every built-in item's action (undo, redo, fit, zoom, grid, lay out, copy, select all). Unknown ids are ignored and reported back to the host (idea Q9). | must |
| FR-22 | **Events to the host.** The host is told (idea Q9): after each change to the diagram (one notice per undoable step, and on undo and redo), with the new diagram and whether it differs from the last diagram the host marked as saved; when the selection changes, with the selected ids; and when the view changes. A host can mark the current diagram as saved. | must |
| FR-23 | **Theme.** The colours, fonts, spacing and borders of the toolbar, menus, context menu, canvas background, grid lines and selection marks are set through documented CSS custom properties with defaults. A host changes them in its own stylesheet; no style of the editor leaks out to the rest of the host page (idea Q9). | must |
| FR-24 | **Several editors.** Two editors on one page work independently: their items, selection, history and events do not affect each other. | should |

### `layout-tester` as the first host
| ID    | Requirement | Priority |
|-------|-------------|----------|
| FR-25 | **Tester uses the library toolbar.** `layout-tester` drops its own toolbar and uses the library's, adding **Open…** at the start and its file name as status text at the end. What the user sees and can do is the same as before this change: the same items, order, shortcuts and behaviour, including the Grid choice remembered in the browser (idea Q4). | must |

## Apps and shared data affected
- **Library `diagram-editor`:** gains the toolbar, menu bar, context menu, host items, shortcuts, commands, events, theme and `mount` (FR-7 to FR-24). Becomes public on npm, with a build and Preact as a peer dependency (FR-1, FR-2). Its public entry point grows; current exports stay (FR-9).
- **Library `edge-layouter`:** becomes public on npm in lockstep with `diagram-editor` (FR-1, FR-3); its API does not change.
- **App `layout-tester`:** replaces its toolbar by the library's (FR-25). No other app exists.
- **Repo tooling:** a release workflow (FR-4) and a packed-package check with a blank Preact host (FR-5). Publishing packages and releasing are decisions other apps can notice, so they get root ADRs.
- **Datasets:** none read or written; no contract changes. **Base environment variables:** none.
- **Outside this repo:** OntologyTools' `ontology-diagram-editor` is the first external host; it changes in its own repo, under its own spec.

## Non-functional requirements
- **Accessibility:** the toolbar, menu bar and menus follow the WAI-ARIA toolbar and menu patterns: every item can be reached and used with the keyboard (Tab, arrow keys, Enter, Escape), has an accessible name, and toggles expose pressed or checked.
- **Browsers:** Chromium and WebKit (Safari), as for the editor today.
- **Size:** the published `diagram-editor` package, without its dependencies, stays below 150 kB of minified JavaScript, so that hosts are not slowed down. (idea Q18)
- **Security and privacy:** the packages make no network requests, read no files and store nothing in the browser themselves; texts from the host and the diagram are shown as plain text, never as HTML. Publishing uses provenance and no stored token (FR-4).
- **Compatibility:** a host written against 0.x.y keeps working with any later 0.x.z of the same minor.

## Acceptance criteria
- [ ] AC-1 (FR-1, FR-2, FR-5): Given both packages packed, when they are installed into a blank Preact host outside the workspace with `npm install`, then the host type-checks against the shipped declarations, has exactly one copy of Preact, and shows and edits a diagram in Chromium and WebKit, with no build of this repo.
- [ ] AC-2 (FR-3): Given the two package manifests, then their versions are equal, below 1.0.0, and `diagram-editor` depends on exactly that version of `edge-layouter`; a check fails if not.
- [ ] AC-3 (FR-4): Given the release workflow, when it runs for a tag that differs from the package version, or with a failing gate, then it publishes nothing. When it runs for a matching tag in dry-run mode, then both packages are built and `npm publish --dry-run --provenance` succeeds for both. The workflow has no npm token secret.
- [ ] AC-4 (FR-6): Given each package's README, then it contains an install command and a working embedding example, and names every built-in item id, item kind, command, event and CSS custom property.
- [ ] AC-5 (FR-8): Given a page without Preact in its own code, when it calls `mount(element, options)`, then the editor shows the diagram; changing options through the handle updates the shown items; `destroy()` leaves the element empty and, afterwards, pressing a shortcut runs nothing.
- [ ] AC-6 (FR-9): Given the current public exports, then each is still exported after this change.
- [ ] AC-7 (FR-10): Given chrome `toolbar`, `menu bar` and `none` in turn, then a toolbar, a menu bar or no chrome is shown; left out, a toolbar is shown.
- [ ] AC-8 (FR-11): Given an open diagram, when each built-in item is used, then it has the same effect as the matching `layout-tester` control today; Undo and Redo are disabled when there is nothing to undo or redo, and Fit, zoom, Lay out edges and Copy for Draw.io are disabled when no diagram is open.
- [ ] AC-9 (FR-12): Given built-in "Copy for Draw.io" hidden, then it appears neither in the toolbar, the Edit menu nor the context menu. Given Undo hidden, then Cmd/Ctrl+Z does nothing. Given the View menu hidden, then the menu bar has no View menu.
- [ ] AC-10 (FR-13): Given one host item of each kind, then each is shown and works: the button and toggle run their action, the toggle shows pressed, the drop-down and the picker report the chosen value, the status text shows its text. When the host changes a label, pressed state, enabled state or picker value, then the shown item changes without re-creating the editor.
- [ ] AC-11 (FR-14): Given a host item placed after "redo", and one at the start, then the toolbar shows them in those positions; in menu-bar mode, given an item placed in the Edit menu, then it is in the Edit menu.
- [ ] AC-12 (FR-15, FR-16): Given menu-bar mode and a host File menu with Open… and Save…, then the bar shows File, Edit, View, Layout in that order, with the built-in entries of FR-15; the Grid entry is checked when the grid is shown; the Layout menu marks the current algorithm; a host picker shows as a submenu with its value marked; status text shows at the end; each entry with a shortcut shows it.
- [ ] AC-13 (FR-17, FR-18): Given a host Save item with shortcut Cmd/Ctrl+S, then pressing Cmd+S on macOS (Ctrl+S elsewhere) runs it, and its tooltip or menu entry shows the shortcut; built-in items show theirs.
- [ ] AC-14 (FR-19): Given the focus on a host button outside the editor, when Cmd/Ctrl+Z is pressed, then the editor undoes. Given the focus in a host text field, then it does not. Given a host item with shortcut Cmd/Ctrl+A, then pressing it runs only the host action, not Select all. Given a host item that is disabled, then its shortcut runs nothing.
- [ ] AC-15 (FR-20): Given a right-click on an unselected shape, then that shape becomes the selection and a menu with Copy for Draw.io and the host's shape items opens; choosing a host item calls it with that shape's id. Given a right-click on the empty canvas, then a menu with Select all, Fit and the host's canvas items opens, and a host item gets the clicked point. Escape closes it without effect.
- [ ] AC-16 (FR-21): Given an open diagram, when the host selects an element by id and centres on it, then it is selected and its middle is in the middle of the pane, at the same zoom if it fits. Given an unknown id, then nothing changes and the host is told which ids were unknown.
- [ ] AC-17 (FR-22): Given a host subscribed to events, when the user drags a shape, then the host gets exactly one change notice marked "unsaved"; after the host marks it saved and the user undoes, then it gets a notice marked "unsaved"; after redo, "saved". Selecting a shape gives one selection notice with its id; panning gives view notices.
- [ ] AC-18 (FR-23): Given a host stylesheet that sets the documented toolbar background and grid line colour properties, then the toolbar and the grid lines use those colours. Given the editor on a page, then no element outside the editor's container changes its computed style.
- [ ] AC-19 (FR-24): Given two editors on one page, when the user edits one and presses Cmd/Ctrl+Z after clicking in it, then only that one changes, and only its host listeners are told.
- [ ] AC-20 (FR-25): Given `layout-tester` after this change, then its existing end-to-end tests pass unchanged (except two assertions that follow FR-11 and FR-17: Copy for Draw.io is disabled with no diagram, and the Grid tooltip shows the platform's shortcut form; idea Q23), and its toolbar shows Open…, Layout, Undo, Redo, Fit, −, +, Grid, Copy for Draw.io and the file name, in that order.
- [ ] AC-21 (Accessibility): Given the toolbar, then Tab reaches it and the arrow keys move between items; given the menu bar, then Enter or the down arrow opens a menu, the arrow keys move within it and Escape closes it; every item has an accessible name.
- [ ] AC-22 (Size): Given the built `diagram-editor` package, then its minified JavaScript, without dependencies, is below the size limit; a check fails if not.

## Edge cases and failure modes
- **Host gives an item an id that already exists** (built-in or its own): the editor is not shown with two items of one id; the host gets a clear error naming the id.
- **Host places an item relative to an unknown or hidden id:** the item goes to the end of the toolbar or menu and the host is warned in the console.
- **Host hides every item:** no empty toolbar or menu bar is drawn.
- **A shortcut owned by the browser** (Cmd/Ctrl+S, Cmd/Ctrl+Shift+G): taken over while the editor is on the page, as draw.io does; if a browser does not allow it, the item still works by click.
- **Two editors and a shortcut:** it goes to the editor the user last clicked or focused in, and only to it (idea Q18).
- **Host action throws:** the editor stays usable, the menu closes, and the error reaches the host (it is not swallowed silently).
- **Context menu opened during a drag:** the drag is cancelled first, as with Escape.
- **Narrow pane:** toolbar items wrap onto a second line rather than being cut off.
- **Host Preact version outside the peer range:** npm reports the peer conflict at install time.
- **Tag pushed for an already published version:** the workflow fails before publishing and publishes nothing.

## Open questions
None. Both points open at drafting were settled at approval (idea Q18).
