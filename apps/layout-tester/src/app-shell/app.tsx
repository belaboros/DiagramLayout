// The tester around the embedded editor: toolbar, messages and file browser.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/App.tsx at 9c1f0ad (Apache 2.0).
import { DiagramEditor, type Diagram } from "@diagram-layout/diagram-editor";
import { useState } from "preact/hooks";
import type { ApiClient } from "./api-client.ts";
import { FileBrowser } from "./file-browser.tsx";
import { Messages } from "./messages.tsx";
import { PageChoice } from "./page-choice.tsx";
import { Toolbar } from "./toolbar.tsx";
import { useGridChoice } from "./use-grid-choice.ts";
import { usePaste } from "./use-paste.ts";
import { useTester } from "./use-tester.ts";

export interface AppProps {
  client: ApiClient;
  /** Shown at the start; without it, the file browser is open. */
  sample?: Diagram;
}

export function App({ client, sample }: Readonly<AppProps>) {
  const tester = useTester(client, sample);
  const grid = useGridChoice();
  const [isBrowsing, setBrowsing] = useState(!sample);
  const { session, state, view, algorithm } = tester;
  const closeIfShown = (isShown: boolean) => {
    if (isShown) setBrowsing(false);
  };
  usePaste((text) => void tester.paste(text).then(closeIfShown));
  return (
    <div class="app">
      <Toolbar
        tester={tester}
        grid={grid}
        onOpen={() => {
          setBrowsing(true);
        }}
      />
      <Messages messages={tester.messages} onDismiss={tester.dismiss} />
      <div class="workspace">
        <main class="diagram-pane" ref={view.pane}>
          {state.diagram && (
            <DiagramEditor
              diagram={state.diagram}
              routing={{ algorithm }}
              showGrid={grid.shown}
              selection={state.selection}
              viewport={view.viewport}
              onSelect={session.select}
              onEdit={session.edit}
              onViewport={view.setViewport}
            />
          )}
        </main>
        {isBrowsing && (
          <FileBrowser
            client={client}
            onPick={(path) => void tester.open(path).then(closeIfShown)}
            onClose={() => {
              setBrowsing(false);
            }}
          />
        )}
        {tester.pageChoice && <PageChoice {...tester.pageChoice} />}
      </div>
    </div>
  );
}
