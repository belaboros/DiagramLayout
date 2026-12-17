// Adapted from OntologyTools, apps/ontology-diagram-editor/src/drawio/xml.ts at 9c1f0ad (Apache 2.0).

export interface XmlElement {
  tag: string;
  attrs?: Readonly<Record<string, string | number>>;
  children?: readonly XmlElement[];
}

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["\t", "&#9;"],
  ["\n", "&#10;"],
  ["\r", "&#13;"],
]);

/** Also drops the control characters that XML can't hold. */
function escaped(value: string): string {
  const characters = Array.from(value, (one) => {
    const entity = ENTITIES.get(one);
    if (entity !== undefined) return entity;
    return one < " " ? "" : one;
  });
  return characters.join("");
}

export function writeXml({
  tag,
  attrs = {},
  children = [],
}: XmlElement): string {
  const pairs = Object.entries(attrs).map(
    ([name, value]) => ` ${name}="${escaped(String(value))}"`,
  );
  const start = `<${tag}${pairs.join("")}`;
  if (children.length === 0) return `${start}/>`;
  return `${start}>${children.map(writeXml).join("")}</${tag}>`;
}
