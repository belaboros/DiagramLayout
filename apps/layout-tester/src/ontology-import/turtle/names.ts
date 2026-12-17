// Display names: the label in English, else without a language, else the first by language; without a label the
// prefixed name, else the whole IRI.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/names.ts at 9c1f0ad (Apache 2.0).
import type { Triples } from "./triples.ts";
import { V } from "./vocabulary.ts";

interface Label {
  value: string;
  language: string;
}

function labelsOf(triples: Triples, iri: string): Label[] {
  return triples
    .objects(iri, V.label)
    .flatMap((term) =>
      term.termType === "Literal"
        ? [{ value: term.value, language: term.language }]
        : [],
    );
}

const isEnglish = ({ language }: Label) =>
  language === "en" || language.startsWith("en-");

function bestOf(labels: readonly Label[]): string | undefined {
  const best =
    labels.find(isEnglish) ??
    labels.find(({ language }) => language === "") ??
    labels.toSorted((a, b) => a.language.localeCompare(b.language))[0];
  return best?.value;
}

export function namesFrom(
  triples: Triples,
  prefixes: ReadonlyMap<string, string>,
): (iri: string) => string {
  // The longest namespace is the most specific one.
  const longestFirst = [...prefixes].toSorted(
    ([, a], [, b]) => b.length - a.length,
  );
  const prefixed = (iri: string) => {
    for (const [prefix, namespace] of longestFirst) {
      const name = iri.slice(namespace.length);
      const isIn = namespace !== "" && iri.startsWith(namespace);
      if (isIn && /^[\w.-]*$/.test(name)) return `${prefix}:${name}`;
    }
    return iri;
  };
  return (iri) => bestOf(labelsOf(triples, iri)) ?? prefixed(iri);
}
