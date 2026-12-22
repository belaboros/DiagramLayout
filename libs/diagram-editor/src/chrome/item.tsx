// One toolbar item per kind (FR-13): button, toggle, drop-down, picker, status text, and the split button of
// Layout Edges. Every action goes through `run`, as a click on the controller would.
import type { RefObject } from "preact";
import { useRef } from "preact/hooks";
import type { RunArgument } from "../controller/commands.ts";
import type { ItemChoice, ShownItem } from "../items/types.ts";
import { parseShortcut, shortcutLabel } from "../shortcuts/parse.ts";
import { isMac } from "../view/selection.ts";
import { Menu, PopupFrame, usePopup, type PopupEntry } from "./menu.tsx";

export type Run = (id: string, argument?: RunArgument) => void;

interface ItemProps {
  item: ShownItem;
  run: Run;
}

/** The shortcut as it is shown on this platform, such as "⌘⇧S". */
export const shortcutText = (shortcut: string | undefined) =>
  shortcut === undefined ? undefined : shortcutLabel(shortcut, isMac());

/** The shortcut for `aria-keyshortcuts`, such as "Meta+Shift+S". */
export function ariaKeys(text: string | undefined): string | undefined {
  const shortcut = text === undefined ? undefined : parseShortcut(text);
  if (!shortcut) return undefined;
  const mod = isMac() ? "Meta" : "Control";
  const parts = [
    shortcut.ctrl && "Control",
    shortcut.mod && mod,
    shortcut.alt && "Alt",
    shortcut.shift && "Shift",
  ].filter((part): part is string => typeof part === "string");
  const key =
    shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key;
  return [...new Set(parts), key].join("+");
}

/** The tooltip, with the shortcut in brackets (FR-17). */
function tooltipOf({ label, tooltip, shortcut }: ShownItem) {
  const text = shortcutText(shortcut);
  if (text === undefined) return tooltip;
  return `${tooltip ?? label} (${text})`;
}

/** With an icon, the label is only the accessible name. */
const nameOf = ({ icon, label }: ShownItem) =>
  icon === undefined ? undefined : label;

function ItemButton({ item, run }: Readonly<ItemProps>) {
  return (
    <button
      type="button"
      class={item.className}
      disabled={item.disabled}
      aria-label={nameOf(item)}
      aria-pressed={item.kind === "toggle" ? !!item.pressed : undefined}
      aria-keyshortcuts={ariaKeys(item.shortcut)}
      title={tooltipOf(item)}
      onClick={() => {
        run(item.id);
      }}
    >
      {item.icon ?? item.label}
    </button>
  );
}

/** The choices of an item as menu entries; radio entries when the item has a current value. */
export function choiceEntries(
  item: ShownItem,
  choose: (choice: ItemChoice) => void,
): PopupEntry[] {
  return (item.choices ?? []).map((choice) => ({
    type: "item",
    key: choice.value,
    label: choice.label,
    role: item.value === undefined ? "menuitem" : "menuitemradio",
    checked: choice.value === item.value,
    onChoose: () => {
      choose(choice);
    },
  }));
}

/** The options of Layout Nodes: a group of radio entries for each, in a list that stays open. */
const optionGroups = (options: readonly ShownItem[], run: Run): PopupEntry[] =>
  options.map((option) => ({
    type: "group",
    key: option.id,
    label: option.label,
    entries: choiceEntries(option, ({ value }) => {
      run(option.id, value);
    }).map((entry) => ({ ...entry, staysOpen: true })),
  }));

/** The names of the "▾" of a split button and of its list. */
const splitNames = ({ options, label }: ShownItem) =>
  options
    ? { button: `${label}: options`, list: `${label}: options` }
    : { button: "Choose the algorithm", list: "Algorithms" };

interface PopupButtonProps extends ItemProps {
  /** Split: the button beside the main one, with only "▾". */
  isSplit: boolean;
  trigger: RefObject<HTMLButtonElement | null>;
  popup: ReturnType<typeof usePopup>;
}

/** A drop-down, or the "▾" of a split button, with its list. */
function PopupButton(props: Readonly<PopupButtonProps>) {
  const { item, run, isSplit, trigger } = props;
  const { isOpen, setOpen, close } = props.popup;
  const entries = item.options
    ? optionGroups(item.options, run)
    : choiceEntries(item, ({ value }) => {
        run(item.id, value);
      });
  const name = isSplit ? splitNames(item).button : nameOf(item);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        class={isSplit ? undefined : item.className}
        disabled={item.disabled}
        aria-label={name}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title={isSplit ? undefined : tooltipOf(item)}
        onClick={() => {
          setOpen(!isOpen);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {isSplit ? "▾" : (item.icon ?? item.label)}
      </button>
      {isOpen ? (
        <Menu
          entries={entries}
          label={isSplit ? splitNames(item).list : item.label}
          onClose={close}
        />
      ) : null}
    </>
  );
}

function Popup({ item, run }: Readonly<ItemProps>) {
  const isSplit = item.kind === "split";
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = usePopup(trigger);
  const frameClass = isSplit ? "de-popup de-split" : "de-popup";
  return (
    <PopupFrame
      className={frameClass}
      isOpen={popup.isOpen}
      onOutside={() => {
        popup.close("tab");
      }}
    >
      {isSplit ? (
        <ItemButton
          item={{ ...item, kind: "button" }}
          run={(id) => {
            // The list of options stays open after a choice; it would cover the new layout.
            if (item.options) popup.close("tab");
            run(id);
          }}
        />
      ) : null}
      <PopupButton
        item={item}
        run={run}
        isSplit={isSplit}
        trigger={trigger}
        popup={popup}
      />
    </PopupFrame>
  );
}

function Picker({ item, run }: Readonly<ItemProps>) {
  return (
    <select
      class={item.className}
      disabled={item.disabled}
      aria-label={item.label}
      title={item.tooltip}
      value={item.value}
      onChange={(event) => {
        run(item.id, event.currentTarget.value);
      }}
    >
      {(item.choices ?? []).map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

function Status({ item }: Readonly<{ item: ShownItem }>) {
  const className = ["de-status", item.className].filter(Boolean).join(" ");
  return (
    <span class={className} title={item.tooltip}>
      {item.icon ?? item.label}
    </span>
  );
}

/** One item of the toolbar, drawn by its kind. */
export function ToolbarItem(props: Readonly<ItemProps>) {
  switch (props.item.kind) {
    case "split":
    case "dropdown":
      return <Popup {...props} />;
    case "picker":
      return <Picker {...props} />;
    case "status":
      return <Status item={props.item} />;
    default:
      return <ItemButton {...props} />;
  }
}
