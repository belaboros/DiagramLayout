// What the importer needs from an ontology: its terms, the links between them, and some orders.

/** How detailed a diagram is: 1 core, 2 basic, 3 detailed, 4 technical. Each level has its own layout file. */
export type Level = 1 | 2 | 3 | 4;

export type TermKind = "class" | "individual" | "external";

export interface Term {
  kind: TermKind;
  label: string;
  /** The lowest level of detail that shows it. */
  level: Level;
  /** Labels of the classes of an individual, and of the superclasses of a class; sorted. */
  parents: readonly string[];
}

export type LinkKind =
  "subclass" | "property" | "some" | "only" | "type" | "assertion" | "value";

export interface Link {
  kind: LinkKind;
  source: string;
  target: string;
  /** The IRI of the property. */
  predicate: string;
  /** Empty for a subclass. */
  label: string;
  /** The lowest level of detail that shows it, if it shows both ends. */
  level: Level;
}

export interface Ontology {
  /** By IRI. */
  terms: ReadonlyMap<string, Term>;
  /** By the key that layout files use. */
  links: ReadonlyMap<string, Link>;
  /** Individuals in the order in which a class lists them (`owl:oneOf`), by class. */
  closedLists: ReadonlyMap<string, readonly string[]>;
  /** IRIs in the order in which the file describes them. */
  order: readonly string[];
}

/** The part of an IRI after the last "#" or "/". */
export const lastPart = (iri: string): string =>
  iri.split(/[#/]/).findLast((part) => part !== "") ?? iri;

/** The same order in every language, unlike `localeCompare`. */
export const byCode = (a: string, b: string): number => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};
