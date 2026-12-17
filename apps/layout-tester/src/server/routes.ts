// The answers to the routes of the API contract.
import path from "node:path";
import {
  API,
  type ListEntry,
  type ListResponse,
  type SessionInfo,
} from "../api-contract/index.ts";
import { kindOf, openFile } from "./files.ts";
import { RequestError } from "./request-error.ts";
import type { FolderEntry, Sandbox } from "./sandbox.ts";

type Route = (sandbox: Sandbox, query: URLSearchParams) => Promise<unknown>;

function toListed({ name, isFolder }: FolderEntry): ListEntry | undefined {
  const kind = isFolder ? "folder" : kindOf(name);
  return kind && { name, kind };
}

const isFolder = ({ kind }: ListEntry) => kind === "folder";

const list: Route = async (sandbox, query): Promise<ListResponse> => {
  const folder = query.get("folder") ?? "";
  const entries = (await sandbox.list(folder))
    .map(toListed)
    .filter((entry) => entry !== undefined);
  return {
    folder,
    entries: [
      ...entries.filter(isFolder),
      ...entries.filter((entry) => !isFolder(entry)),
    ],
  };
};

const file: Route = (sandbox, query) => {
  const name = query.get("path");
  if (!name) throw new RequestError(400, "The path is missing");
  return openFile(sandbox, name);
};

const session: Route = (sandbox): Promise<SessionInfo> =>
  Promise.resolve({ rootName: path.basename(sandbox.root) });

const ROUTES = new Map<string, Route>([
  [API.session, session],
  [API.list, list],
  [API.file, file],
]);

export async function answerApi(
  sandbox: Sandbox,
  pathname: string,
  query: URLSearchParams,
): Promise<unknown> {
  const route = ROUTES.get(pathname);
  if (!route) throw new RequestError(404, "Unknown route");
  return route(sandbox, query);
}
