# Spec 0004 · Show / hide grid toggle

- **Status:** implemented
- **Scope:** system (library `diagram-editor`, app `layout-tester`)
- **Idea:** [0004-show-hide-grid-toggle](../../ideas/0004-show-hide-grid-toggle.md)
- **Last updated:** 2026-12-21

## Problem
The editor always draws grid lines behind the diagram. They help while shapes are placed, but they get in the way when the user wants to show the finished diagram to someone, or take a screenshot of it. Today the only way to get a clean picture is to copy it into draw.io.

## Goals
- The user can hide the grid lines to present a diagram, and show them again, with one click or one shortcut.
- Snapping behaves exactly as it does now, whether the grid is shown or hidden.
- Any application that embeds `diagram-editor` can show or hide the grid too.

## Non-goals
- A presentation mode that hides anything else: selection handles, snap guide lines and the toolbar stay as they are (idea Q2).
- Turning snapping on or off, or changing the grid step.
- Remembering the choice per diagram, or writing it into opened files or into what "Copy for Draw.io" puts on the clipboard (idea Q3).

## Users and scenarios
1. As an algorithm developer, I want to hide the grid when the layout is finished, so that I can show or capture a clean diagram.
2. As an algorithm developer, I want the grid to stay hidden after I reload the tester or open another diagram, so that I don't have to hide it again each time.
3. As a developer of another application that embeds `diagram-editor`, I want to tell the editor whether to draw the grid, so that my application can offer the same choice.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Library option.** `diagram-editor` takes an option that says whether the grid lines are drawn. When it is left out, they are drawn, so applications that embed the editor today see no change. When the grid is hidden, the canvas shows its plain background colour instead. | must |
| FR-2 | **Snapping unchanged.** Dragging shapes, moving them with Shift+arrow keys, and every other snap behave the same whether the grid is shown or hidden: shapes still land on grid positions when no other shape is near (idea: "snap to grid stays as it is"). | must |
| FR-3 | **Toolbar toggle.** The tester's toolbar has a "Grid" toggle button that shows or hides the grid and shows whether the grid is currently shown. It is enabled also when no diagram is open (idea Q6). | must |
| FR-4 | **Shortcut.** draw.io's grid shortcut, Cmd+Shift+G on macOS and Ctrl+Shift+G elsewhere, does the same as the toggle button (idea Q5). It works wherever the tester has the keyboard focus, except while the user types in a text field. The button's tooltip names the shortcut. | must |
| FR-5 | **Remembered.** The tester remembers the choice in the browser: after a reload, and for every diagram opened later, the grid is shown or hidden as last chosen. The first time, the grid is shown (idea Q3). | must |
| FR-6 | **Nothing else changes.** Hiding or showing the grid doesn't change the diagram, the selection, the viewport, or the undo and redo history. | must |

## Apps and shared data affected
- **Library `diagram-editor`:** gains the option of FR-1 on its public component. Existing callers keep working without a change; no other library is touched.
- **App `layout-tester`:** gains the toolbar toggle, the shortcut and the remembered choice (FR-3 to FR-5), stored in the browser's local storage.
- **Datasets:** none read or written; no contract changes. No base environment variables. No other app depends on this change.

## Non-functional requirements
- **Accessibility:** the toggle button exposes its state to assistive technology (pressed / not pressed) and can be used with the keyboard.
- **Reliability:** if the browser refuses local storage (private mode, storage disabled), the toggle still works for the open page; the grid is then shown after a reload, and no error is shown.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given the editor rendered without the grid option, then it draws the grid lines as before. Given it rendered with the grid hidden, then no grid lines are drawn and the canvas has its plain background colour; set to shown, the lines are drawn again.
- [ ] AC-2 (FR-2): Given a shape dragged to a place where no other shape is near, with the grid hidden, then it lands on the same grid position as with the grid shown. The same holds for Shift+arrow, and for a drag that snaps to another shape.
- [ ] AC-3 (FR-3): Given the tester with the grid shown, when the user clicks "Grid", then the grid lines disappear and the button shows "not pressed"; clicking again shows them and the button shows "pressed". This also works with no diagram open.
- [ ] AC-4 (FR-4): Given the tester, when the user presses Cmd+Shift+G (macOS) or Ctrl+Shift+G (other systems), then the grid is toggled as by the button. When the focus is in a text field, the keys do not toggle the grid. The button's tooltip names the shortcut.
- [ ] AC-5 (FR-5): Given the grid was hidden, when the page is reloaded and another diagram is opened, then the grid is still hidden. Given a browser with nothing stored, then the grid is shown.
- [ ] AC-6 (FR-6): Given an open diagram with a selection, zoomed and panned, after one edit, when the grid is toggled, then the diagram, selection and viewport are unchanged, and Undo undoes the edit, not the toggle.
- [ ] AC-7 (Reliability): Given local storage throws on access, when the user toggles the grid, then it toggles, no error is shown, and after a reload the grid is shown.

## Edge cases and failure modes
- **Local storage unavailable or holding an unknown value:** treated as "shown".
- **Shortcut owned by the browser:** in Chrome and Safari on macOS, Cmd+Shift+G is "Find previous". The tester takes it over while it has the focus, as draw.io does; if a browser does not let the page take it over, the toolbar button still works.
- **Zoomed far out:** the editor already leaves out minor grid lines that would be too dense; hiding hides all lines, showing restores that behaviour.
- **A drag in progress when the shortcut is pressed:** the grid toggles; the drag and its snapping go on unchanged.

## Open questions
- None.
