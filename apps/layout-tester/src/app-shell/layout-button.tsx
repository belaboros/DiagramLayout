// "Layout Edges" with its "▾" (FR-18, FR-19): the list of algorithms comes from the library.
import { listAlgorithms } from "@diagram-layout/edge-layouter";
import { useEffect, useRef, useState } from "preact/hooks";

interface LayoutButtonProps {
  disabled: boolean;
  /** The id of the chosen algorithm. */
  algorithm: string;
  onLayOut: () => void;
  onChoose: (algorithm: string) => void;
}

interface AlgorithmListProps {
  algorithm: string;
  onChoose: (algorithm: string) => void;
  onClose: () => void;
}

function AlgorithmList(props: Readonly<AlgorithmListProps>) {
  const { algorithm, onChoose, onClose } = props;
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    menu.current?.querySelector("button")?.focus();
  }, []);
  return (
    <div
      ref={menu}
      class="algorithms"
      role="menu"
      tabindex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      {listAlgorithms().map(({ id, name }) => (
        <button
          key={id}
          type="button"
          role="menuitemradio"
          aria-checked={id === algorithm}
          onClick={() => {
            onClose();
            onChoose(id);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** Calls back on a press anywhere outside the element. */
function usePressOutside(
  element: { readonly current: HTMLElement | null },
  onPress: () => void,
) {
  useEffect(() => {
    const listener = (event: Event) => {
      const isInside =
        event.target instanceof Node && element.current?.contains(event.target);
      if (!isInside) onPress();
    };
    // While capturing: the canvas doesn't pass its presses on.
    document.addEventListener("pointerdown", listener, true);
    return () => {
      document.removeEventListener("pointerdown", listener, true);
    };
  });
}

export function LayoutButton(props: Readonly<LayoutButtonProps>) {
  const { disabled, algorithm, onLayOut, onChoose } = props;
  const [isOpen, setOpen] = useState(false);
  const element = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
  };
  usePressOutside(element, close);
  return (
    <div class="layout-edges" ref={element}>
      <button type="button" disabled={disabled} onClick={onLayOut}>
        Layout Edges
      </button>
      <button
        type="button"
        disabled={disabled}
        aria-label="Choose the algorithm"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
        }}
      >
        ▾
      </button>
      {isOpen && (
        <AlgorithmList
          algorithm={algorithm}
          onChoose={onChoose}
          onClose={close}
        />
      )}
    </div>
  );
}
