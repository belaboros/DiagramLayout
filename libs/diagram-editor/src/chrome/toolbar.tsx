// The toolbar (FR-10, FR-11, FR-13): a WAI-ARIA toolbar whose items wrap onto more lines in a narrow pane.
import { useRef } from "preact/hooks";
import type { ShownItem } from "../items/types.ts";
import { ToolbarItem, type Run } from "./item.tsx";
import { onFocusIn, useRoving } from "./roving.ts";

interface ToolbarProps {
  items: readonly ShownItem[];
  run: Run;
}

export function Toolbar({ items, run }: Readonly<ToolbarProps>) {
  const bar = useRef<HTMLDivElement>(null);
  const onKeyDown = useRoving(bar);
  if (items.length === 0) return null;
  return (
    <div
      ref={bar}
      class="de-toolbar"
      role="toolbar"
      aria-label="Diagram tools"
      onKeyDown={onKeyDown}
      onFocusIn={onFocusIn}
    >
      {items.map((item) => (
        <ToolbarItem key={item.id} item={item} run={run} />
      ))}
    </div>
  );
}
