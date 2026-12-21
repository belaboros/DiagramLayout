// The tester around the library's editor and its toolbar (spec 0003): messages, file browser and page choice.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/App.tsx at 9c1f0ad (Apache 2.0).
import { Editor, type Diagram } from "@diagram-layout/diagram-editor";
import { useState } from "preact/hooks";
import type { ApiClient } from "./api-client.ts";
import { FileBrowser } from "./file-browser.tsx";
import { Messages } from "./messages.tsx";
import { PageChoice } from "./page-choice.tsx";
import { usePaste } from "./use-paste.ts";
import { useTester } from "./use-tester.ts";

export interface AppProps {
  client: ApiClient;
  /** Shown at the start; without it, the file browser is open. */
  sample?: Diagram;
}

export function App({ client, sample }: Readonly<AppProps>) {
  const [isBrowsing, setBrowsing] = useState(!sample);
  const tester = useTester(client, sample, () => {
    setBrowsing(true);
  });
  const closeIfShown = (isShown: boolean) => {
    if (isShown) setBrowsing(false);
  };
  usePaste((text) => void tester.paste(text).then(closeIfShown));
  // The editor's toolbar, the messages and the workspace are the rows of `.app` (styles.css). The workspace lies
  // exactly over the editor's pane, so it is also the box of the diagram pane.
  return (
    <div class="app">
      <Editor editor={tester.editor} />
      <div class="messages">
        <Messages messages={tester.messages} onDismiss={tester.dismiss} />
      </div>
      <div class="workspace diagram-pane">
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
