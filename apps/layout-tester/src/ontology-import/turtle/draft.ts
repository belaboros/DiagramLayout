// What the steps of the reader share: the triples, and the terms and links found so far.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/build.ts at 9c1f0ad (Apache 2.0).
import {
  byCode,
  type Link,
  type LinkKind,
  type Term,
  type TermKind,
} from "../ontology.ts";
import { DEFAULT_LEVEL, levelOf } from "./levels.ts";
import type { Triples } from "./triples.ts";
import { CLASS_TYPES, PROPERTY_TYPES, V } from "./vocabulary.ts";

export interface Draft {
  triples: Triples;
  nameOf: (iri: string) => string;
  classes: ReadonlySet<string>;
  properties: ReadonlySet<string>;
  objectProperties: ReadonlySet<string>;
  terms: Map<string, Term>;
  links: Map<string, Link>;
}

export function startDraft(
  triples: Triples,
  nameOf: (iri: string) => string,
): Draft {
  const withType = (types: ReadonlySet<string>) => {
    const isOne = (iri: string) =>
      triples.typesOf(iri).some((type) => types.has(type));
    return new Set(triples.subjects.filter(isOne));
  };
  return {
    triples,
    nameOf,
    classes: withType(CLASS_TYPES),
    properties: withType(PROPERTY_TYPES),
    objectProperties: withType(new Set([V.ObjectProperty])),
    terms: new Map(),
    links: new Map(),
  };
}

/** Adds a term if it isn't there. `parents` are IRIs. */
export function addTerm(
  { terms, triples, nameOf }: Draft,
  iri: string,
  kind: TermKind,
  parents: readonly string[] = [],
) {
  if (terms.has(iri)) return;
  terms.set(iri, {
    kind,
    label: nameOf(iri),
    level: levelOf(triples, iri) ?? DEFAULT_LEVEL,
    parents: [...new Set(parents.map(nameOf))].toSorted(byCode),
  });
}

/** Kinds whose label is the name of the property and this word. */
const WORDS: Partial<Record<LinkKind, string>> = {
  some: " some",
  only: " only",
  value: " value",
};

const labelOf = ({ nameOf }: Draft, kind: LinkKind, predicate: string) => {
  if (kind === "subclass") return "";
  return kind === "type" ? "a" : nameOf(predicate) + (WORDS[kind] ?? "");
};

/** Adds a link with the level of its property. Of two links with the same key the lower level counts. */
export function addLink(
  draft: Draft,
  { kind, source, predicate, target }: Omit<Link, "label" | "level">,
  ownLevel: Link["level"] = 1,
) {
  const { links, triples } = draft;
  const key = `${kind} ${source} ${predicate} ${target}`;
  const isOfProperty = kind !== "subclass" && kind !== "type";
  const ofProperty = isOfProperty ? levelOf(triples, predicate) : undefined;
  const level = Math.max(ofProperty ?? 1, ownLevel);
  const known = links.get(key)?.level ?? level;
  links.set(key, {
    kind,
    source,
    target,
    predicate,
    label: labelOf(draft, kind, predicate),
    level: Math.min(level, known) as Link["level"],
  });
}
