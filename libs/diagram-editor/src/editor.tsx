// `<Editor editor>` (FR-7, FR-10): draws a controller's chrome, its canvas and its stylesheet. It keeps no state of
// its own besides what is open on the screen; everything else is the controller's (ADR-1009).
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { ContextMenu, useContextMenu } from "./chrome/context-menu.tsx";
import { MenuBar } from "./chrome/menu-bar.tsx";
import { Toolbar } from "./chrome/toolbar.tsx";
import { STYLES } from "./chrome/styles.ts";
import type {
  Editor as EditorHandle,
  EditorState,
} from "./controller/create-editor.ts";
import { registerShortcuts } from "./shortcuts/dispatch.ts";
import { DiagramEditor } from "./view/diagram-editor.tsx";

export interface EditorProps {
  editor: EditorHandle;
}

/** The controller's state, drawn again after each change of it. */
function useEditorState(editor: EditorHandle): EditorState {
  const [state, setState] = useState(editor.state());
  useEffect(() => {
    setState(editor.state());
    return editor.subscribe(() => {
      setState(editor.state());
    });
  }, [editor]);
  return state;
}

/** Tells the controller the size of the pane, now and on each resize: Fit and the zoom buttons use it. */
function usePaneSize(
  pane: { readonly current: HTMLElement | null },
  editor: EditorHandle,
) {
  useLayoutEffect(() => {
    const element = pane.current;
    if (!element) return undefined;
    const measure = () => {
      editor.setPane({ w: element.clientWidth, h: element.clientHeight });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [editor]);
}

/** The shortcuts of the shown items, page-wide, while the editor is on the page (FR-17 to FR-19). */
function useShortcuts(
  root: { readonly current: HTMLElement | null },
  editor: EditorHandle,
) {
  useEffect(
    () =>
      registerShortcuts({
        contains: (node) => root.current?.contains(node) ?? false,
        items: () => editor.state().items.active,
        run: (id) => {
          editor.run(id);
        },
      }),
    [editor],
  );
}

export function Editor({ editor }: Readonly<EditorProps>) {
  const state = useEditorState(editor);
  const root = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  usePaneSize(pane, editor);
  useShortcuts(root, editor);
  const contextMenu = useContextMenu({
    items: () => editor.state().items.context,
    viewport: () => editor.state().viewport,
    canvas: () => pane.current?.querySelector("svg"),
  });
  const { session, items, options } = state;
  const chrome = options.chrome ?? "toolbar";
  const run = (id: string, argument?: Parameters<EditorHandle["run"]>[1]) => {
    editor.run(id, argument);
  };
  return (
    <div ref={root} class="de-editor" data-chrome={chrome}>
      <style>{STYLES}</style>
      {chrome === "toolbar" ? (
        <Toolbar items={items.toolbar} run={run} />
      ) : null}
      {chrome === "menubar" ? (
        <MenuBar
          menus={items.menus}
          bar={items.bar}
          status={items.status}
          run={run}
        />
      ) : null}
      <div class="de-pane" ref={pane}>
        {session.diagram ? (
          <DiagramEditor
            diagram={session.diagram}
            routing={{ algorithm: state.algorithm }}
            showGrid={state.grid}
            selection={session.selection}
            viewport={state.viewport}
            onSelect={editor.session.select}
            onEdit={editor.session.edit}
            onViewport={editor.setViewport}
            onContextMenu={contextMenu.open}
          />
        ) : null}
        {contextMenu.menu ? (
          <ContextMenu
            menu={contextMenu.menu}
            run={run}
            onClose={contextMenu.close}
          />
        ) : null}
      </div>
    </div>
  );
}
