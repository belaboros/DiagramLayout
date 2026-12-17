// The HTTP routes and messages shared by the server and the browser. There are only GET requests, and every
// path in them is relative to the start folder, with "/" between its parts.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/api/index.ts at 9c1f0ad (Apache 2.0).

export const API = {
  session: "/api/session",
  /** ?folder=<path>, empty for the start folder */
  list: "/api/list",
  /** ?path=<path> */
  file: "/api/file",
} as const;

export interface SessionInfo {
  /** The name of the start folder, without the folders above it. */
  rootName: string;
}

/** What a file in the list holds: a draw.io diagram, or the layout of an ontology diagram. */
export type FileKind = "drawio" | "ontology";

export interface ListEntry {
  name: string;
  kind: "folder" | FileKind;
}

export interface ListResponse {
  folder: string;
  entries: ListEntry[];
}

interface DrawioFile {
  kind: "drawio";
  path: string;
  text: string;
}

/** A file that belongs to a layout file, or the reason why it can't be read. */
export type CompanionFile =
  { name: string; text: string } | { name: string; problem: string };

/** The visibility level of a layout file: each level of an ontology diagram has its own file. */
export type Level = 1 | 2 | 3 | 4;

interface OntologyFile {
  kind: "ontology";
  path: string;
  text: string;
  level: Level;
  turtle: CompanionFile;
  /** Levels 1 up to the one below the opened file. */
  lowerLevels: CompanionFile[];
}

export type FileResponse = DrawioFile | OntologyFile;

/** The body of every answer that isn't a success. */
export interface ErrorResponse {
  error: string;
}
