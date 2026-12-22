// The tester around the library's editor (spec 0003, FR-25): the editor owns the diagram, the view, the toolbar and
// its shortcuts; the tester adds Open… and the file name, and shows what happened as messages.
import {
  createEditor,
  type Diagram,
  type EditorHandle,
  type HostItem,
} from "@diagram-layout/diagram-editor";
import { elkLayouter } from "@diagram-layout/diagram-editor/elk";
import { useRef, useState } from "preact/hooks";
import type { ApiClient } from "./api-client.ts";
import { commandMessages, errorMessage } from "./copy.ts";
import { exportName } from "./export-name.ts";
import { problem, reasonOf, type Message } from "./messages.tsx";
import { readDrawio, readOntology, type Opened } from "./open-file.ts";
import { readGridShown, rememberGrid } from "./use-grid-choice.ts";
import { usePageChoice, type Choice } from "./use-page-choice.ts";

export interface Tester {
  editor: EditorHandle;
  messages: readonly Message[];
  dismiss: (message: Message) => void;
  /** Whether the file is open now. If not, a message says why, and the open diagram stays. */
  open: (path: string) => Promise<boolean>;
  /** The same for a text from the clipboard. */
  paste: (text: string) => Promise<boolean>;
  /** Set while the user has to choose a page. */
  pageChoice: Choice | undefined;
}

type SetMessages = (messages: readonly Message[]) => void;

function useMessages() {
  const [messages, setMessages] = useState<readonly Message[]>([]);
  const dismiss = (message: Message) => {
    setMessages((all) => all.filter((other) => other !== message));
  };
  return { messages, setMessages, dismiss };
}

/** Of two diagrams that are opened one after the other, the second counts. */
function useRequests() {
  const last = useRef(0);
  /** Starts a request and gives a function that tells whether it is still the last one. */
  return () => {
    last.current += 1;
    const request = last.current;
    return () => request === last.current;
  };
}

/** Open… at the start of the toolbar, the file name at its end. */
const hostItems = (title: string, onOpen: () => void): HostItem[] => [
  {
    id: "open",
    kind: "button",
    label: "Open…",
    place: "start",
    action: onOpen,
  },
  { id: "file-name", kind: "status", label: title, className: "file-name" },
];

/** The editor, with the stored grid choice, telling its outcomes as messages. */
function useEditor(
  sample: Diagram | undefined,
  onOpen: () => void,
  setMessages: SetMessages,
): EditorHandle {
  const [editor] = useState(() => {
    const created = createEditor({
      diagram: sample,
      grid: readGridShown(),
      items: hostItems(sample ? "Sample" : "No diagram", onOpen),
      svgFileName: exportName(undefined, undefined),
      nodeLayouter: elkLayouter(),
    });
    rememberGrid(created);
    created.on("command", (event) => {
      const messages = commandMessages(event);
      if (messages) setMessages(messages);
    });
    created.on("error", (event) => {
      setMessages([errorMessage(event)]);
    });
    return created;
  });
  return editor;
}

export function useTester(
  client: ApiClient,
  sample: Diagram | undefined,
  onOpen: () => void,
): Tester {
  const { messages, setMessages, dismiss } = useMessages();
  const editor = useEditor(sample, onOpen, setMessages);
  const pages = usePageChoice();
  const startRequest = useRequests();

  /**
   * Shows what `read` gives; if it fails, a message says why after `failure`, and the open diagram stays.
   * `path` is the opened file, which names the export; undefined for a pasted text.
   */
  const show = async (
    name: string,
    failure: string,
    read: () => Promise<Opened | undefined>,
    path?: string,
  ) => {
    pages.cancel();
    const isLast = startRequest();
    try {
      const opened = await read();
      if (!opened || !isLast()) return false;
      editor.open(opened.diagram);
      const title =
        opened.page === undefined ? name : `${name} · ${opened.page}`;
      editor.setOptions({
        items: hostItems(title, onOpen),
        svgFileName: exportName(path, opened.page),
      });
      setMessages(opened.messages);
      return true;
    } catch (error) {
      if (isLast()) setMessages([problem(`${failure}: ${reasonOf(error)}`)]);
      return false;
    }
  };

  const open = (path: string) =>
    show(
      path,
      `${path} can't be opened`,
      async () => {
        const file = await client.file(path);
        return file.kind === "ontology"
          ? readOntology(file)
          : readDrawio(file.text, pages.ask);
      },
      path,
    );

  const paste = async (text: string) => {
    if (text.trim())
      return show("Pasted diagram", "The pasted text can't be shown", () =>
        readDrawio(text, pages.ask),
      );
    setMessages([problem("The clipboard holds no text")]);
    return false;
  };

  return {
    editor,
    messages,
    dismiss,
    open,
    paste,
    pageChoice: pages.choice,
  };
}
