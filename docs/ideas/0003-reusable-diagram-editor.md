# 0003 · Reusable diagram editor for applications in other repos

- **Status:** in-progress
- **Scope:** system
- **Captured:** 2026-12-20
- **Spec:** [0003-reusable-diagram-editor](../specs/0003-reusable-diagram-editor/spec.md)

## Original idea

> turn the diagram drawing & editing capability into a reusable library.
> I want to use it in multiple applications I build.
>
> The applications are in other git repos.
> What are the options?

## Added by the user later

### 2026-12-21

> * the diagram editor shall be customizable and extendable
> * the parent application should be able to configure which menu items to show/hide
> * e.g.: hide the "open..." button, add its own "open..." and "save..." buttons
> * the parent application can configure whether to show a menu or a tool-bar

## Q&A log

### 2026-12-20 · idea · Q1
**Asked by:** user
**Q:** "The applications are in other git repos. What are the options?"
**Options offered:** free text
**A:** (summary) The code is already a library, [`libs/diagram-editor`](../../libs/diagram-editor/README.md), but only this repo can use it: it has no build step and is marked `private`. Its dependency `edge-layouter` can already be packed and installed elsewhere, so both packages have to be delivered. There are two separate choices.

How the other repos get it:

1. Public npm packages: normal installs and version numbers; needs an npm scope, a release process and care with breaking changes.
2. GitHub Packages: the same release work, but every computer and CI job that installs it needs a token, even for public packages.
3. Package files (`.tgz`) attached to GitHub releases: no registry or account; updates are manual, and the editor's dependency on `edge-layouter` has to be bundled or installed by hand.
4. Git dependency, submodule or copied source: no release step, but npm can't install a subfolder of a git repo, and the other repos would take on this repo's build or drift apart.

What the applications embed:

- A. The Preact component as it is: least work; suits Preact applications, and others can mount it with Preact's `render`.
- B. A framework-neutral `mount(element, options)` function, or a custom element, around it: works with any framework.
- C. A React version: only useful if all applications use React.

Recommended: 1 with B, trying it first with a package file in one real application. It depends on which frameworks the applications use and whether the packages may be public.
**Effect:** None yet; `/spec` decides.

### 2026-12-21 · spec · Q2
**Asked by:** Claude
**Q:** "[spec · clarifying question] Which UI frameworks do the applications in your other repos use (or will use) to host the diagram editor?"
**Options offered:** Preact; React; Plain TS / no framework; Other / not decided yet (multi-select)
**A:** "Check the first candiate parent app: https://github.com/belaboros/OntologyTools/tree/main/apps/ontology-diagram-editor"
**Effect:** Claude reads that app to find its framework and how it would embed the editor; the first host application is OntologyTools' `ontology-diagram-editor`.

### 2026-12-21 · spec · Q3
**Asked by:** Claude
**Q:** "[spec · clarifying question] How should the other repos get the packages (diagram-editor plus its dependency edge-layouter)?"
**Options offered:** Public npm (Recommended); GitHub Packages; .tgz on GitHub releases; tgz first, npm later
**A:** "Public npm (Recommended)"
**Effect:** Both packages are published to the public npm registry with semantic versions.

### 2026-12-21 · spec · Q4
**Asked by:** Claude
**Q:** "[spec · clarifying question] Should the toolbar that layout-tester has today move into the library, as a built-in but configurable toolbar/menu, with layout-tester becoming its first customer (adding its own Open… and Layout items)?"
**Options offered:** Yes, move it (Recommended); Library gets new one; tester unchanged; No built-in toolbar
**A:** "Yes, move it (Recommended)"
**Effect:** The library gets a built-in, configurable toolbar/menu; layout-tester switches to it and adds its own items.

### 2026-12-21 · spec · Q5
**Asked by:** Claude
**Q:** "[spec · scope] I propose scope = system (it changes the diagram-editor and edge-layouter libraries, layout-tester, and adds release tooling). Do you agree?"
**Options offered:** System (Recommended); Something else
**A:** "System (Recommended)"
**Effect:** Scope is `system`; the spec lives in `docs/specs/0003-reusable-diagram-editor/`.

### 2026-12-21 · spec · Q6
**Asked by:** Claude
**Q:** "[spec · clarifying question] Where does this spec end for OntologyTools? Switching ontology-diagram-editor over to the library happens in the OntologyTools repo, and that app has features our library lacks (segment dragging, frames/grids panels, Export SVG...)."
**Options offered:** Publish + prove here (Recommended); Also adopt in OntologyTools; Prove in OntologyTools only
**A:** "Publish + prove here (Recommended)"
**Effect:** Done = both packages on npm, a test in this repo installs the packed packages into a blank Preact app, and layout-tester uses the library toolbar. Adopting it in OntologyTools is a separate spec in that repo; missing OntologyTools features are non-goals here.

### 2026-12-21 · spec · Q7
**Asked by:** Claude
**Q:** "[spec · clarifying question] Which kinds of items must a host application be able to add to the toolbar/menu?"
**Options offered:** Buttons; Toggles and drop-downs; Pickers and status text; Keyboard shortcuts (multi-select)
**A:** "Buttons, Toggles and drop-downs, Pickers and status text, Keyboard shortcuts, Menus and MenuItems "
**Effect:** Host items can be buttons, toggles, drop-downs, pickers and status text, each optionally with a keyboard shortcut; the host can also add whole menus and add menu items to menus.

### 2026-12-21 · spec · Q8
**Asked by:** Claude
**Q:** "[spec · clarifying question] What does the \"menu\" option mean to you, compared with the toolbar?"
**Options offered:** Menu bar with drop-downs; One overflow menu (☰); Toolbar, menu bar, or both; Toolbar, menu or none
**A:** "Menu bar with drop-downs"
**Effect:** "Menu" means a menu bar with drop-down menus (File / Edit / View style); the host chooses menu bar or toolbar.

### 2026-12-21 · spec · Q9
**Asked by:** Claude
**Q:** "[spec · clarifying question] 'Customizable and extendable': which of these belong in THIS spec (beyond the toolbar/menu)?"
**Options offered:** Select & centre from host; Change notifications; Theme via CSS variables; Right-click context menu (multi-select)
**A:** "Select & centre from host, Change notifications, Right-click context menu, Theme via CSS variables"
**Effect:** All four are in scope: host-driven select and centre, notifications of edits and selection, a host-extendable context menu, and theming through CSS variables.

### 2026-12-21 · spec · Q10
**Asked by:** Claude
**Q:** "[spec · clarifying question] Which built-in items should the library's toolbar/menu offer (each one can be hidden by the host)? Open… stays a host item, because only the host knows where files come from."
**Options offered:** Undo, Redo; Fit, Zoom − / +, Grid; Lay out edges ▾; Copy for Draw.io, Select all (multi-select)
**A:** "Undo, Redo, Fit, Zoom − / +, Grid, Lay out edges ▾, Copy for Draw.io, Select all"
**Effect:** All of these are built-in items, each one hideable; Open… is a host item.

### 2026-12-21 · spec · Q11
**Asked by:** Claude
**Q:** "[spec · clarifying question] Besides the Preact component, should the package also offer a framework-neutral entry point for hosts that don't use Preact?"
**Options offered:** Preact + mount() (Recommended); Preact only; Preact + custom element
**A:** "Preact + mount() (Recommended)"
**Effect:** The package offers the Preact component (Preact as a peer dependency) and a framework-neutral `mount(element, options)` that returns a handle.

### 2026-12-21 · spec · Q12
**Asked by:** Claude
**Q:** "[spec · clarifying question] How should releases to npm happen?"
**Options offered:** GitHub Action on tag (Recommended); Manual npm publish; Changesets workflow
**A:** "GitHub Action on tag (Recommended)"
**Effect:** Pushing a version tag runs the gate, builds and publishes both packages with npm provenance through trusted publishing; no long-lived npm token in the repo.

### 2026-12-21 · spec · Q13
**Asked by:** Claude
**Q:** "[spec · clarifying question] How should the two packages be versioned?"
**Options offered:** Lockstep, start 0.x (Recommended); Lockstep, start 1.0.0; Independent versions
**A:** "Lockstep, start 0.x (Recommended)"
**Effect:** Both packages always share one version, starting at 0.x; a breaking change bumps the minor.

### 2026-12-21 · spec · Q14
**Asked by:** Claude
**Q:** "[spec · clarifying question] In menu-bar mode, is this default menu structure right? (The host can add menus, such as File, and add items to any menu.)"
**Options offered:** Edit / View / Layout (Recommended) (preview: Edit = Undo, Redo, Select all, Copy for Draw.io; View = Fit, Zoom in, Zoom out, Grid; Layout = the algorithms; a host File menu goes first); Edit / View only; Host decides everything
**A:** "Edit / View / Layout (Recommended)"
**Effect:** Built-in menus are Edit, View and Layout; host menus such as File can be added, by default before them.

### 2026-12-21 · spec · Q15
**Asked by:** Claude
**Q:** "[spec · clarifying question] What should the right-click context menu contain by default?"
**Options offered:** Some built-ins + host items (Recommended); Host items only
**A:** "Some built-ins + host items (Recommended)"
**Effect:** On a shape or edge: Copy for Draw.io (selection); on the canvas: Select all and Fit; host items follow; built-ins can be hidden.

### 2026-12-21 · spec · Q16
**Asked by:** Claude
**Q:** "[spec · clarifying question] When should keyboard shortcuts (built-in and host) work, and what if a host shortcut equals a built-in one?"
**Options offered:** Focus in editor; host wins (Recommended); Whole page; host wins; Focus in editor; conflict is an error
**A:** "Whole page; host wins"
**Effect:** Shortcuts act anywhere on the page unless a text field has focus; a host item with the same shortcut replaces the built-in one.

### 2026-12-21 · spec · Q17
**Asked by:** Claude
**Q:** "[spec · clarifying question] Which npm names should the packages use? (The @diagram-layout scope is free; you'd create the npm organisation once.)"
**Options offered:** @diagram-layout/* (Recommended); Personal scope @belaboros/*
**A:** "@diagram-layout/* (Recommended)"
**Effect:** The packages are published as `@diagram-layout/diagram-editor` and `@diagram-layout/edge-layouter`; the user creates the npm organisation `diagram-layout` once.

### 2026-12-21 · spec · Q18
**Asked by:** Claude
**Q:** "[spec · approval] Do you approve spec 0003 (system scope; the summary is in the chat, the full text in docs/specs/0003-reusable-diagram-editor/spec.md)? It has two open points: (1) with two editors on one page, a page-wide shortcut goes to the editor the user last clicked or focused in; (2) a proposed size limit of 150 kB of minified JS, which the plan will confirm."
**Options offered:** Approve, accept both; Approve, size limit open; Changes needed
**A:** "Approve, accept both"
**Effect:** Spec 0003 approved. With two editors on one page, shortcuts go to the one last clicked or focused in; the size limit is 150 kB of minified JavaScript without dependencies.

### 2026-12-21 · plan · Q19
**Asked by:** Claude
**Q:** "[plan · clarifying question] npm trusted publishing (FR-4) only works for packages that already exist on npm. Its first publish has to be done another way. The spec bans long-lived tokens and publishing from a developer's computer. How should @diagram-layout/edge-layouter and @diagram-layout/diagram-editor be created the first time?"
**Options offered:** One-time CI token (Recommended); Manual placeholder; npm staged publishing
**A:** "One-time CI token (Recommended)"
**Effect:** The first release (0.1.0) is a one-off bootstrap run of the release workflow. It uses a granular npm token that expires within a day, stored as a GitHub secret only for that run and deleted afterwards. The user then sets up trusted publishing for both packages, and every later release runs without a token. FR-4 in the spec now says so.

### 2026-12-21 · plan · Q20
**Asked by:** Claude
**Q:** "[plan · spec change] FR-14 puts the built-in toolbar items in FR-11 order (Undo, Redo, Select all, Copy, Fit, Zoom in, Zoom out, Grid, Lay out). AC-20 asks for the tester's current order (Layout, Undo, Redo, Fit, −, +, Grid, Copy) with no Select all. A host can't reorder or partly hide built-ins, so both can't hold. Which should change?"
**Options offered:** Tester order (Recommended); Let hosts reorder; Change AC-20
**A:** "Tester order (Recommended)"
**Effect:** The default toolbar order becomes Lay out edges, Undo, Redo, Fit, Zoom out, Zoom in, Grid, Copy for Draw.io. Select all is not a toolbar button; it is in the Edit menu, in the canvas context menu and on Cmd/Ctrl+A. FR-11 and FR-14 are reworded to match.

### 2026-12-21 · plan · Q21
**Asked by:** Claude
**Q:** "[plan · spec change] FR-11 says built-ins keep the tester's current enabled state. AC-8 says Copy for Draw.io is disabled when no diagram is open. Today the tester's Copy is always enabled and says 'Nothing was copied: there is no diagram'. Which should win?"
**Options offered:** Disabled, as AC-8 (Recommended); Enabled, as today
**A:** "Disabled, as AC-8 (Recommended)"
**Effect:** Copy for Draw.io is disabled when no diagram is open; FR-11 names this as a deliberate change from the tester.

### 2026-12-21 · plan · Q22
**Asked by:** Claude
**Q:** "[plan · plan approval] Do you approve plan 0003? (summary in the chat; full text in docs/specs/0003-reusable-diagram-editor/plan.md and tasks.md, 19 tasks; approving also accepts the proposed ADRs 1007–1009; the plan is 13.6 KB, above the 12 KB target, because of the 22-row verification map)"
**Options offered:** Approve; Changes needed
**A:** "Approve"
**Effect:** Plan 0003 approved; ADR-1007, ADR-1008 and ADR-1009 accepted; the idea is planned.

### 2026-12-21 · implement · Q23
**Asked by:** Claude
**Q:** "[implement · spec conflict] With the tester on the library toolbar (T12), 72 of its 74 e2e tests pass unchanged, but AC-20 asks for all of them unchanged and two assertions can't hold: (1) copy.spec clicks Copy for Draw.io with no diagram open and expects 'there is no diagram', but Copy is now disabled then (Q21, AC-8); (2) grid.spec expects the Grid tooltip to contain 'Cmd/Ctrl+Shift+G', but the library shows the platform form, 'Ctrl+Shift+G' or '⌘⇧G' (FR-17, T5). How should this be resolved?"
**Options offered:** Update the two e2e assertions (Recommended); Change the library to match the tester; Update copy.spec only, keep 'Cmd/Ctrl' text in the library
**A:** "Update the two tests (Recommended)"
**Effect:** copy.spec now expects Copy for Draw.io to be disabled with no diagram open; grid.spec accepts the platform form of the shortcut ("Ctrl+Shift+G" or "⌘⇧G") in the Grid tooltip. AC-20 notes these two assertions as the only changes to the tester's e2e tests; the library stays as it is. In the same grid test, the shortcut is now pressed with the Mod key of the page's user agent (`modOf` in the tester's `e2e/support.ts`, as in the library's e2e), because Playwright's "ControlOrMeta" follows the computer, not the emulated browser.

### 2026-12-21 · implement · Q24
**Asked by:** Claude
**Q:** "[implement · user action needed] T18 (release workflow) is written: `.github/workflows/release.yml` and `docs/releasing.md`. Its local checks pass (zizmor, a publish dry run of both packages, the 'not on npm yet' check). The rest of its check can only run after the workflow is on `main` on GitHub: one manual run with dry-run and the matching tag v0.1.0 must pass, and one with a wrong tag must fail in the verify job, publishing nothing. Should T18 be ticked now, with those two runs left as a follow-up for you, or stay open until you have merged and run them?"
**Options offered:** Tick now, runs as a follow-up (Recommended); Keep T18 open until the runs pass
**A:** "Tick now, runs later (Recommended)"
**Effect:** T18 is ticked. After merging, the user starts the two `workflow_dispatch` runs of `release.yml` (dry run with tag v0.1.0 passes; a wrong tag fails in verify) and records their links in the table at the end of `docs/releasing.md`; until then AC-3 is verified only locally.

### 2026-12-21 · review · Q25
**Asked by:** Claude
**Q:** "[review-spec · review] FR-4 says that if any step fails, neither package is published. The release workflow publishes edge-layouter and then diagram-editor in two separate steps. If the second publish fails, edge-layouter is already on npm, and npm has no way to publish both at once. docs/releasing.md explains how to recover, but the guarantee only holds for failures before the publish job. How should this be resolved?"
**Options offered:** Narrow FR-4 (Recommended): the guarantee covers every failure before the publish job, and a re-run publishes only the missing package; Keep FR-4, add a re-run safeguard; Accept as is
**A:** "Narrow FR-4 (Recommended)"
**Effect:** FR-4 in spec.md now promises "neither is published" only for failures before the publish job, and a re-run publishes only the package that is still missing. Follow-up task F1 makes the publish job skip a version that is already on npm.

### 2026-12-21 · implement · Q26
**Asked by:** Claude
**Q:** "[implement · ADR conflict] F1 is implemented: the release workflow now skips a package whose version is already on npm, so a re-run after a failed second publish publishes only diagram-editor (FR-4 as narrowed in Q25). But the accepted ADR-1008 still says the verify job requires that 'neither version is on npm yet', and that after a partial publish 'the next run refuses the tag, so the fix is a new patch version'. The repo rule says accepted ADRs are never edited, only superseded. ADR-1008 has not been merged to main yet. How should the ADR be brought in line?"
**Options offered:** New ADR-1010 that supersedes ADR-1008 (Recommended); Edit ADR-1008 in place, since it was never merged; Leave ADR-1008 as is
**A:** "New ADR-1010 supersedes (Recommended)"
**Effect:** ADR-1010 restates ADR-1008 with the re-run behaviour of F1 and the conditional bootstrap token of F2; ADR-1008 is `superseded by ADR-1010` (only its status line changed) and the ADR index is updated. Current references to ADR-1008 (workflow, release tooling, `docs/releasing.md`, `.claude/rules/js-ts.md`, `architecture.md`) now point to ADR-1010. F1 is ticked.


### 2026-12-21 · implement · Q27
**Asked by:** Claude
**Q:** "[implement · user action needed] Spec 0003 has one task left, F4, and only you can do it. The release workflow (.github/workflows/release.yml) passes its local checks. Its last check (AC-3, idea Q24) can only run once the work is merged to main on GitHub. After the merge you run release.yml by hand twice, both with dry-run on. With tag v0.1.0 it must pass. With a wrong tag such as v9.9.9 it must fail in the verify job and publish nothing. The two run links then go into the table at the end of docs/releasing.md. Nothing is merged yet: all of spec 0003's changes are uncommitted on main. How should F4 go ahead?"
**Options offered:** Merge now, then do the runs (Recommended); Leave F4 open and wrap up without it; Drop the runs (AC-3 checked locally only)
**A:** "Merge now, then runs (Recommended)"
**Effect:** F4 stays open. The coordinator runs /review-spec 0003 and merges the work (/bb-git-workflow:finish, pr-auto-merge). The user then starts both `workflow_dispatch` runs of `release.yml` and sends their links; a later session records them in the table at the end of `docs/releasing.md` and ticks F4.

### 2026-12-21 · implement · Q28
**Asked by:** Claude
**Q:** "Pull request #8 failed its end-to-end check on GitHub: `npm run check:release` installs Preact with `npm install --offline`, which needs the registry metadata for preact in the npm cache; it was cached locally, not on the CI runner (`ENOTCACHED`). Should I make that fix on this branch?"
**Options offered:** Fix it on this branch (drop `--offline`, or seed the npm cache before the step in `e2e.yml` and `release.yml`); leave it
**A:** "yes, fix the check:release offline install on this branch"
**Effect:** Follow-up task F5: `check:release` installs with `--prefer-offline` (cache when present, registry otherwise); `plan.md` notes the cause. Checked against an empty npm cache.
