// The settings of the tester, from the layered environment (ADR-0012).
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/server/cli.ts at 9c1f0ad (Apache 2.0).
import path from "node:path";
import { isFolder } from "./sandbox.ts";

const DEFAULT_PORT = 5179;

export interface Settings {
  root: string;
  port: number;
  openBrowser: boolean;
}

type Environment = Readonly<Record<string, string | undefined>>;

function rootFrom(value: string, startedIn: string): string {
  const root = path.resolve(startedIn, value);
  if (!isFolder(root))
    throw new Error(`LAYOUT_TESTER_ROOT: ${root} is not a folder`);
  return root;
}

function portFrom(value: string): number {
  if (!value) return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 0 || port > 65_535)
    throw new Error(
      `LAYOUT_TESTER_PORT must be a number from 0 to 65535, not "${value}"`,
    );
  return port;
}

function switchFrom(value: string): boolean {
  if (!["", "true", "false"].includes(value))
    throw new Error(
      `LAYOUT_TESTER_OPEN_BROWSER must be true or false, not "${value}"`,
    );
  return value !== "false";
}

/** Throws an error that names the variable with a wrong value. */
export function readSettings(env: Environment, cwd: string): Settings {
  const valueOf = (name: string) => env[name]?.trim() ?? "";
  return {
    // npm runs the script in the folder of the app, and INIT_CWD is where the user started it.
    root: rootFrom(valueOf("LAYOUT_TESTER_ROOT"), env["INIT_CWD"] ?? cwd),
    port: portFrom(valueOf("LAYOUT_TESTER_PORT")),
    openBrowser: switchFrom(valueOf("LAYOUT_TESTER_OPEN_BROWSER")),
  };
}
