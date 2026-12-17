// The state of the tester and what its buttons do.
import {
  createSession,
  layOutAll,
  type Diagram,
  type Session,
  type SessionState,
} from "@diagram-layout/diagram-editor";
import { listAlgorithms } from "@diagram-layout/edge-layouter";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { ApiClient } from "./api-client.ts";
import { copyForDrawio } from "./copy.ts";
import { problem, reasonOf, type Message } from "./messages.tsx";
import { readDrawio, readOntology, type Opened } from "./open-file.ts";
import { usePageChoice, type Choice } from "./use-page-choice.ts";
import { useView } from "./use-view.ts";

export interface Tester {
  session: Session;
  state: SessionState;
  view: ReturnType<typeof useView>;
  /** The id of the chosen algorithm. */
  algorithm: string;
  title: string;
  messages: readonly Message[];
  dismiss: (message: Message) => void;
  /** Makes this the chosen algorithm and lays out the edges with it, as one undo step. */
  layOut: (algorithm: string) => void;
  /** Whether the file is open now. If not, a message says why, and the open diagram stays. */
  open: (path: string) => Promise<boolean>;
  /** The same for a text from the clipboard. */
  paste: (text: string) => Promise<boolean>;
  /** Puts the selected shapes, or the whole diagram, on the clipboard; a message tells the result. */
  copy: () => Promise<void>;
  /** Set while the user has to choose a page. */
  pageChoice: Choice | undefined;
}

function useSessionState(session: Session): SessionState {
  const [state, setState] = useState(session.state);
  useLayoutEffect(
    () =>
      session.subscribe(() => {
        setState(session.state());
      }),
    [session],
  );
  return state;
}

/** Cmd/Ctrl+Z, with Shift to redo. */
function useUndoKeys({ undo, redo }: Session) {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const isCommand = event.metaKey || event.ctrlKey;
      if (!isCommand || event.key.toLowerCase() !== "z") return;
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    };
    document.addEventListener("keydown", listener);
    return () => {
      document.removeEventListener("keydown", listener);
    };
  }, [undo, redo]);
}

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

export function useTester(client: ApiClient, sample?: Diagram): Tester {
  const [session] = useState(() => createSession(sample));
  const state = useSessionState(session);
  const view = useView(state.diagram);
  const [algorithm, setAlgorithm] = useState(
    () => listAlgorithms()[0]?.id ?? "",
  );
  const [title, setTitle] = useState(sample ? "Sample" : "No diagram");
  const { messages, setMessages, dismiss } = useMessages();
  const pages = usePageChoice();
  const startRequest = useRequests();
  useUndoKeys(session);
  useLayoutEffect(view.fit, []);

  const layOut = (chosen: string) => {
    setAlgorithm(chosen);
    try {
      session.edit((diagram) => layOutAll(diagram, { algorithm: chosen }));
      setMessages([]);
    } catch (error) {
      setMessages([problem(`The layout failed: ${reasonOf(error)}`)]);
    }
  };

  /** Shows what `read` gives; if it fails, a message says why after `failure`, and the open diagram stays. */
  const show = async (
    name: string,
    failure: string,
    read: () => Promise<Opened | undefined>,
  ) => {
    pages.cancel();
    const isLast = startRequest();
    try {
      const opened = await read();
      if (!opened || !isLast()) return false;
      session.open(opened.diagram);
      view.show(opened.diagram);
      setTitle(opened.page === undefined ? name : `${name} · ${opened.page}`);
      setMessages(opened.messages);
      return true;
    } catch (error) {
      if (isLast()) setMessages([problem(`${failure}: ${reasonOf(error)}`)]);
      return false;
    }
  };

  const open = (path: string) =>
    show(path, `${path} can't be opened`, async () => {
      const file = await client.file(path);
      return file.kind === "ontology"
        ? readOntology(file)
        : readDrawio(file.text, pages.ask);
    });

  const paste = async (text: string) => {
    if (text.trim())
      return show("Pasted diagram", "The pasted text can't be shown", () =>
        readDrawio(text, pages.ask),
      );
    setMessages([problem("The clipboard holds no text")]);
    return false;
  };

  return {
    session,
    state,
    view,
    algorithm,
    title,
    messages,
    dismiss,
    layOut,
    open,
    paste,
    copy: async () => {
      setMessages([await copyForDrawio(session.state())]);
    },
    pageChoice: pages.choice,
  };
}
