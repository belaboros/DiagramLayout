// The folders and files that can be opened (FR-10), from the start folder downwards.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/FileBrowser.tsx at 9c1f0ad (Apache 2.0).
import { useEffect, useState } from "preact/hooks";
import type { ListEntry, ListResponse } from "../api-contract/index.ts";
import type { ApiClient } from "./api-client.ts";
import { reasonOf } from "./messages.tsx";

interface FileBrowserProps {
  client: ApiClient;
  onPick: (path: string) => void;
  onClose: () => void;
}

const pathOf = (folder: string, name: string) =>
  folder ? `${folder}/${name}` : name;
const parentOf = (folder: string) => folder.split("/").slice(0, -1).join("/");

/** Undefined while it is on its way. */
type Listing = ListResponse | { problem: string } | undefined;

function useListing(client: ApiClient, folder: string): Listing {
  const [listing, setListing] = useState<Listing>();
  useEffect(() => {
    let isCurrent = true;
    const show = (next: Listing) => {
      if (isCurrent) setListing(next);
    };
    client.list(folder).then(show, (error: unknown) => {
      show({ problem: reasonOf(error) });
    });
    return () => {
      isCurrent = false;
    };
  }, [client, folder]);
  return listing;
}

function useRootName(client: ApiClient): string {
  const [name, setName] = useState("");
  useEffect(() => {
    // If the server doesn't answer, the list already says so.
    client.session().then(
      ({ rootName }) => {
        setName(rootName);
      },
      () => undefined,
    );
  }, [client]);
  return name;
}

interface EntriesProps {
  listing: Listing;
  onEnter: (folder: string) => void;
  onPick: (path: string) => void;
}

function Entries({ listing, onEnter, onPick }: Readonly<EntriesProps>) {
  if (!listing) return null;
  if ("problem" in listing) return <p role="alert">{listing.problem}</p>;
  const { folder, entries } = listing;
  const choose = ({ name, kind }: ListEntry) => {
    (kind === "folder" ? onEnter : onPick)(pathOf(folder, name));
  };
  return (
    <>
      {entries.length === 0 && <p>No folders or diagrams here</p>}
      <ul>
        {entries.map((entry) => (
          <li key={entry.name}>
            <button
              type="button"
              class={entry.kind}
              onClick={() => {
                choose(entry);
              }}
            >
              {entry.kind === "folder" ? `${entry.name}/` : entry.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export function FileBrowser(props: Readonly<FileBrowserProps>) {
  const { client, onPick, onClose } = props;
  const [folder, setFolder] = useState("");
  const listing = useListing(client, folder);
  const rootName = useRootName(client);
  return (
    <div class="file-browser" role="dialog" aria-label="Open a diagram">
      <header>
        <strong>{`${rootName}/${folder}`}</strong>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      {folder && (
        <ul>
          <li>
            <button
              type="button"
              class="folder"
              onClick={() => {
                setFolder(parentOf(folder));
              }}
            >
              ../
            </button>
          </li>
        </ul>
      )}
      <Entries listing={listing} onEnter={setFolder} onPick={onPick} />
    </div>
  );
}
