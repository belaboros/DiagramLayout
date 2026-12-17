// What the importers make of a file or a pasted text.
import type { Diagram } from "@diagram-layout/diagram-editor";
import { importPage, readPages } from "../drawio-import/index.ts";
import {
  readOntologyLayout,
  type OntologyFiles,
} from "../ontology-import/index.ts";
import { createMeasurer } from "./measure.ts";
import { problem, type Message } from "./messages.tsx";

export interface Opened {
  diagram: Diagram;
  messages: readonly Message[];
  /** The page that the user chose, if there was a choice. */
  page?: string;
}

/** Gives the index of the chosen page; undefined if the user doesn't want any. */
export type ChoosePage = (
  names: readonly string[],
) => Promise<number | undefined>;

/** The diagram of an ontology layout. Fails with the reason if it can't be read. */
export function readOntology(files: OntologyFiles): Opened {
  const { diagram, messages } = readOntologyLayout(files, createMeasurer());
  return { diagram, messages: messages.map(problem) };
}

/**
 * The diagram in a draw.io text; undefined if the user doesn't choose a page. Fails with the reason if it can't
 * be read.
 */
export async function readDrawio(
  text: string,
  choosePage: ChoosePage,
): Promise<Opened | undefined> {
  const pages = readPages(text);
  const isChoice = pages.length > 1;
  const chosen = isChoice ? await choosePage(pages.map(({ name }) => name)) : 0;
  const page = chosen === undefined ? undefined : pages[chosen];
  if (!page) return undefined;
  const { diagram, messages } = importPage(await page.model());
  return {
    diagram,
    messages: messages.map(problem),
    ...(isChoice ? { page: page.name } : {}),
  };
}
