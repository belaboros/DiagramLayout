// The text of a Turtle file to its terms and links.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/read.ts, parse.ts and closed-lists.ts at
// 9c1f0ad (Apache 2.0).
import { Parser } from "n3";
import type { Ontology } from "../ontology.ts";
import { addTerm, startDraft } from "./draft.ts";
import { namesFrom } from "./names.ts";
import { addProperties } from "./properties.ts";
import { addClasses, addIndividuals } from "./terms.ts";
import {
  idOf,
  indexTriples,
  isBlank,
  readList,
  type Triples,
} from "./triples.ts";
import { V } from "./vocabulary.ts";

/** The first list of a class that names something: its own, or the one of an equivalent class. */
function closedListOf(triples: Triples, iri: string): string[] | undefined {
  const same = triples.objects(iri, V.equivalentClass).filter(isBlank);
  return [iri, ...same.map(idOf)]
    .flatMap((id) => triples.objects(id, V.oneOf))
    .map((head) => readList(triples, head).iris)
    .find((members) => members.length > 0);
}

/** Fails with a message that names the line if the text isn't valid Turtle. */
export function readTurtle(text: string): Ontology {
  const prefixes = new Map<string, string>();
  const quads = new Parser({ format: "text/turtle" }).parse(
    text,
    null,
    (prefix, iri) => {
      prefixes.set(prefix, typeof iri === "string" ? iri : iri.value);
    },
  );
  const triples = indexTriples(quads);
  const draft = startDraft(triples, namesFrom(triples, prefixes));
  addClasses(draft);
  addIndividuals(draft);
  addProperties(draft);
  for (const { source, target } of draft.links.values())
    for (const end of [source, target]) addTerm(draft, end, "external");
  return {
    terms: draft.terms,
    links: draft.links,
    closedLists: new Map(
      triples.subjects.flatMap((iri) => {
        const list = closedListOf(triples, iri);
        return list ? [[iri, list] as const] : [];
      }),
    ),
    order: triples.subjects,
  };
}
