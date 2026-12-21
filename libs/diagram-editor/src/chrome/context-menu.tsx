// The context menu (FR-20): a right click on a shape, an edge or the empty canvas opens it at the pointer, with the
// built-ins and the host's items for what was clicked. Escape, a press elsewhere or a choice closes it.
import type { Point } from "@diagram-layout/edge-layouter";
import { useState } from "preact/hooks";
import type { ContextTarget, ItemContext, ShownItem } from "../items/types.ts";
import type { ContextMenuTarget } from "../view/props.ts";
import { toWorld, type Viewport } from "../view/viewport.ts";
import type { Run } from "./item.tsx";
import { itemEntry } from "./menu-bar.tsx";
import { Menu, PopupFrame, type CloseReason } from "./menu.tsx";

/** An open context menu: where it is, its items, and what their actions are told. */
export interface OpenMenu {
  at: Point;
  items: readonly ShownItem[];
  context: ItemContext;
}

const targetOf = ({ kind }: ContextMenuTarget): ContextTarget =>
  kind === "background" ? "canvas" : kind;

/** A shape or edge is told by its id, the canvas by the clicked point in diagram units. */
function contextOf(
  target: ContextMenuTarget,
  at: Point,
  viewport: Viewport,
): ItemContext {
  return target.kind === "background"
    ? { point: toWorld(viewport, at) }
    : { id: target.id };
}

interface Sources {
  items: () => Readonly<Record<ContextTarget, readonly ShownItem[]>>;
  viewport: () => Viewport;
  /** Where the focus goes back to on Escape: the canvas. */
  canvas: () => HTMLElement | SVGElement | null | undefined;
}

/** Which context menu is open, opening it on a right click and closing it. */
export function useContextMenu(sources: Sources) {
  const [menu, setMenu] = useState<OpenMenu>();
  const open = (target: ContextMenuTarget, at: Point) => {
    const items = sources.items()[targetOf(target)];
    // With every item hidden, no empty menu.
    if (items.length === 0) return;
    setMenu({ at, items, context: contextOf(target, at, sources.viewport()) });
  };
  const close = (reason: CloseReason) => {
    setMenu(undefined);
    if (reason === "escape") sources.canvas()?.focus();
  };
  return { menu, open, close };
}

interface ContextMenuProps {
  menu: OpenMenu;
  run: Run;
  onClose: (reason: CloseReason) => void;
}

export function ContextMenu({
  menu,
  run,
  onClose,
}: Readonly<ContextMenuProps>) {
  const entries = menu.items.map((item) =>
    itemEntry(item, run, item.id, menu.context),
  );
  const [left, top] = menu.at;
  return (
    <PopupFrame
      className="de-context"
      isOpen
      style={{ left, top }}
      onOutside={() => {
        onClose("tab");
      }}
    >
      <Menu entries={entries} label="Context menu" onClose={onClose} />
    </PopupFrame>
  );
}
