// Which files the tester can open, and what belongs to each of them.
import path from "node:path";
import type {
  CompanionFile,
  FileKind,
  FileResponse,
  Level,
} from "../api-contract/index.ts";
import { RequestError } from "./request-error.ts";
import type { Sandbox } from "./sandbox.ts";

const LEVELS: readonly Level[] = [1, 2, 3, 4];

/** `x.owl.ttl.L3.json` is level 3 of `x.owl.ttl`. */
function layoutOf(name: string): { turtle: string; level: Level } | undefined {
  const level = LEVELS.find((l) =>
    name.endsWith(`.owl.ttl.L${String(l)}.json`),
  );
  return level && { turtle: name.slice(0, -".L1.json".length), level };
}

/** Undefined for a file that the tester doesn't open. */
export function kindOf(name: string): FileKind | undefined {
  if (layoutOf(name)) return "ontology";
  const extension = path.extname(name).toLowerCase();
  return extension === ".drawio" || extension === ".xml" ? "drawio" : undefined;
}

// Unlike Buffer.toString, it drops a byte order mark.
const readText = async (sandbox: Sandbox, file: string) =>
  new TextDecoder().decode(await sandbox.read(file));

async function companion(
  sandbox: Sandbox,
  file: string,
): Promise<CompanionFile> {
  const name = path.posix.basename(file);
  try {
    return { name, text: await readText(sandbox, file) };
  } catch (error) {
    const isKnown = error instanceof RequestError;
    return { name, problem: isKnown ? error.message : "Can't be read" };
  }
}

/** A file with everything that is needed to show it. */
export async function openFile(
  sandbox: Sandbox,
  file: string,
): Promise<FileResponse> {
  if (!kindOf(file))
    throw new RequestError(400, "This type of file can't be opened");
  const text = await readText(sandbox, file);
  const layout = layoutOf(file);
  if (!layout) return { kind: "drawio", path: file, text };
  const { turtle, level } = layout;
  const lower = LEVELS.filter((l) => l < level);
  return {
    kind: "ontology",
    path: file,
    text,
    level,
    turtle: await companion(sandbox, turtle),
    lowerLevels: await Promise.all(
      lower.map((l) => companion(sandbox, `${turtle}.L${String(l)}.json`)),
    ),
  };
}
