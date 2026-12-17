// An index over the triples of a Turtle text. The id of a term is its IRI, or "_:" and the label of a blank node.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/triples.ts at 9c1f0ad (Apache 2.0).
import type { Quad, Term } from "n3";
import { V } from "./vocabulary.ts";

export const isIri = (term: Term): boolean => term.termType === "NamedNode";
export const isBlank = (term: Term): boolean => term.termType === "BlankNode";
export const idOf = (term: Term): string =>
  isBlank(term) ? `_:${term.value}` : term.value;

export interface Triples {
  all: readonly Quad[];
  /** IRIs in the order in which they first are a subject. */
  subjects: readonly string[];
  about: (id: string) => readonly Quad[];
  objects: (id: string, predicate: string) => Term[];
  /** The only object, or undefined if there is none or more than one. */
  single: (id: string, predicate: string) => Term | undefined;
  /** The types that are IRIs. */
  typesOf: (id: string) => string[];
}

export function indexTriples(all: readonly Quad[]): Triples {
  const bySubject = new Map<string, Quad[]>();
  for (const quad of all) {
    const id = idOf(quad.subject);
    const others = bySubject.get(id);
    if (others) others.push(quad);
    else bySubject.set(id, [quad]);
  }
  const about = (id: string) => bySubject.get(id) ?? [];
  const objects = (id: string, predicate: string): Term[] =>
    about(id)
      .filter((quad) => quad.predicate.value === predicate)
      .map((quad) => quad.object);
  return {
    all,
    subjects: [...bySubject.keys()].filter((id) => !id.startsWith("_:")),
    about,
    objects,
    single: (id, predicate) => {
      const found = objects(id, predicate);
      return found.length === 1 ? found[0] : undefined;
    },
    typesOf: (id) =>
      objects(id, V.type)
        .filter(isIri)
        .map(({ value }) => value),
  };
}

/**
 * The IRIs in a list. `isComplete` is false if the list also holds something else, or is broken; what can be
 * read of it is still there.
 */
export function readList(
  { single }: Triples,
  head: Term,
): { iris: string[]; isComplete: boolean } {
  const iris = new Set<string>();
  const seen = new Set<string>();
  let isComplete = true;
  let cell: Term | undefined = head;
  while (cell && isBlank(cell) && !seen.has(idOf(cell))) {
    const id = idOf(cell);
    seen.add(id);
    const item = single(id, V.first);
    if (item && isIri(item)) iris.add(item.value);
    else isComplete = false;
    cell = single(id, V.rest);
  }
  return { iris: [...iris], isComplete: isComplete && cell?.value === V.nil };
}
