import { expect, test } from "vitest";
import { byCode } from "../../src/ontology-import/ontology.ts";
import { readTurtle } from "../../src/ontology-import/turtle/read.ts";
import { IRI, turtle } from "./support.ts";

const read = (statements: string) => readTurtle(turtle(statements));
const termOf = (statements: string, name: string) =>
  read(statements).terms.get(IRI + name);

/** "a -kind label-> b" for each link, without the namespace. */
const linksOf = (statements: string) =>
  [...read(statements).links.values()]
    .map(({ source, kind, label, target }) =>
      `${source} -${kind} ${label}-> ${target}`.replaceAll(IRI, ""),
    )
    .toSorted(byCode);

const CLASSES = ":A a owl:Class . :B a owl:Class . :C a owl:Class .\n";
const USES = ':uses a owl:ObjectProperty ; rdfs:label "uses"';

test("names come from the label, English first, then from the prefix", () => {
  const label = (text: string) =>
    termOf(`:A a owl:Class ${text} .`, "A")?.label;
  expect(label('; rdfs:label "Haus"@de , "house"@en , "home"')).toBe("house");
  expect(label('; rdfs:label "Haus"@de , "home"')).toBe("home");
  expect(label('; rdfs:label "maison"@fr , "Haus"@de')).toBe("Haus");
  expect(label("")).toBe(":A");
});

test("classes have their superclasses, individuals their types", () => {
  const text = `${CLASSES}:A rdfs:subClassOf :C , :B , owl:Thing .
    :i a owl:NamedIndividual , :B , :A .`;
  expect(termOf(text, "A")).toMatchObject({
    kind: "class",
    parents: [":B", ":C"],
  });
  expect(termOf(text, "i")).toMatchObject({
    kind: "individual",
    parents: [":A", ":B"],
  });
  expect(linksOf(text)).toEqual([
    "A -subclass -> B",
    "A -subclass -> C",
    "i -type a-> A",
    "i -type a-> B",
  ]);
});

test("a term that is only named is external; properties and the ontology are no shapes", () => {
  const text = `<http://example.org/a> a owl:Ontology .
    :A a owl:Class ; rdfs:subClassOf <urn:other:X> . ${USES} .`;
  const { terms } = read(text);
  expect([...terms.values()].map(({ kind, label }) => [kind, label])).toEqual([
    ["class", ":A"],
    ["external", "urn:other:X"],
  ]);
});

test("a property leads from every class of its domain to every class of its range", () => {
  const union = "[ a owl:Class ; owl:unionOf ( :A :B ) ]";
  expect(
    linksOf(`${CLASSES}${USES} ; rdfs:domain ${union} ; rdfs:range :C .`),
  ).toEqual(["A -property uses-> C", "B -property uses-> C"]);
});

test.each([
  ["no range", ""],
  ["another expression", "; rdfs:range [ a owl:Class ; owl:complementOf :A ]"],
  ["an empty union", "; rdfs:range [ owl:unionOf () ]"],
  ["a union with a literal", '; rdfs:range [ owl:unionOf ( :A "x" ) ]'],
  ["a text", '; rdfs:range "x"'],
])("a property with %s has no link", (_, range) => {
  expect(linksOf(`${CLASSES}${USES} ; rdfs:domain :A ${range} .`)).toEqual([]);
});

test("restrictions with some and only are links, also on individuals", () => {
  const some = (filler: string) =>
    `[ a owl:Restriction ; owl:onProperty :uses ; owl:someValuesFrom ${filler} ]`;
  const only = some(":C").replace("some", "all");
  const text = `${CLASSES}${USES} . :A rdfs:subClassOf ${some(":B")} , ${only} .
    :i a ${some(":A")} . :C rdfs:subClassOf ${some("[ owl:unionOf ( :A :B ) ]")} ,
    [ a owl:Restriction ; owl:onProperty :uses ; owl:minCardinality 1 ] .`;
  expect(linksOf(text)).toEqual([
    "A -only uses only-> C",
    "A -some uses some-> B",
    "i -some uses some-> A",
  ]);
});

const hasValue = (more: string) =>
  `[ a owl:Restriction ; owl:onProperty :uses ; owl:hasValue :i ${more} ]`;

test("a restriction to one value is a link only if it has a level", () => {
  const text = (restrictions: string) =>
    `${CLASSES}${USES} ; :level 2 . :i a :C . :A rdfs:subClassOf ${restrictions} .`;
  expect(linksOf(text(hasValue("")))).toEqual(["i -type a-> C"]);
  const twice = text(`${hasValue("; :level 4")} , ${hasValue("; :level 1")}`);
  expect(linksOf(twice)).toContain("A -value uses value-> i");
  const { links } = read(twice);
  const value = [...links.values()].find(({ kind }) => kind === "value");
  // The lower one of the two restrictions, but not below the level of the property.
  expect(value?.level).toBe(2);
});

test("individuals are linked by object properties only", () => {
  const text = `${CLASSES}${USES} . :size a owl:DatatypeProperty .
    :i a :A ; :uses :j , "text" ; :size 3 . :j a :A .`;
  expect(linksOf(text)).toEqual([
    "i -assertion uses-> j",
    "i -type a-> A",
    "j -type a-> A",
  ]);
});

test("levels go from 1 to 4; the lowest one counts, and 4 if there is none", () => {
  const level = (text: string) =>
    termOf(`:A a owl:Class ${text} .`, "A")?.level;
  expect(level("")).toBe(4);
  expect(level("; :level 3 , 2")).toBe(2);
  expect(level("; :level 0")).toBe(1);
  expect(level("; :level 9")).toBe(4);
  expect(level('; :level "2"')).toBe(2);
  expect(level('; :level "2"@en , "two"')).toBe(4);
});

test("closed lists keep their order, also on an equivalent class", () => {
  const { closedLists } = read(`:A a owl:Class ; owl:oneOf ( :y :x ) .
    :B a owl:Class ; owl:equivalentClass [ owl:oneOf ( :z :x ) ] .`);
  expect(closedLists.get(`${IRI}A`)).toEqual([`${IRI}y`, `${IRI}x`]);
  expect(closedLists.get(`${IRI}B`)).toEqual([`${IRI}z`, `${IRI}x`]);
});

test("text that isn't Turtle is an error with its line", () => {
  expect(() => read(":A a owl:Class ;;; oops")).toThrow(/line 4/);
});
