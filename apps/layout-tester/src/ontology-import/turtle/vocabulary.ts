// IRIs of the RDF, RDFS and OWL terms that the reader interprets.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/reader/vocab.ts at 9c1f0ad (Apache 2.0).
const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";
const RDFS = "http://www.w3.org/2000/01/rdf-schema#";
export const OWL = "http://www.w3.org/2002/07/owl#";

export const V = {
  type: `${RDF}type`,
  first: `${RDF}first`,
  rest: `${RDF}rest`,
  nil: `${RDF}nil`,
  label: `${RDFS}label`,
  subClassOf: `${RDFS}subClassOf`,
  domain: `${RDFS}domain`,
  range: `${RDFS}range`,
  Thing: `${OWL}Thing`,
  Ontology: `${OWL}Ontology`,
  NamedIndividual: `${OWL}NamedIndividual`,
  ObjectProperty: `${OWL}ObjectProperty`,
  Restriction: `${OWL}Restriction`,
  onProperty: `${OWL}onProperty`,
  someValuesFrom: `${OWL}someValuesFrom`,
  allValuesFrom: `${OWL}allValuesFrom`,
  hasValue: `${OWL}hasValue`,
  unionOf: `${OWL}unionOf`,
  oneOf: `${OWL}oneOf`,
  equivalentClass: `${OWL}equivalentClass`,
} as const;

export const CLASS_TYPES: ReadonlySet<string> = new Set([
  `${OWL}Class`,
  `${RDFS}Class`,
]);

/** Types that make an IRI a property, never an individual. */
export const PROPERTY_TYPES: ReadonlySet<string> = new Set([
  V.ObjectProperty,
  `${OWL}DatatypeProperty`,
  `${OWL}AnnotationProperty`,
  `${OWL}TransitiveProperty`,
  `${OWL}SymmetricProperty`,
  `${OWL}FunctionalProperty`,
  `${OWL}InverseFunctionalProperty`,
  `${OWL}AsymmetricProperty`,
  `${OWL}ReflexiveProperty`,
  `${OWL}IrreflexiveProperty`,
  `${RDF}Property`,
]);

/** Types that belong to the languages, not to the ontology. */
export const BUILT_IN_TYPES: ReadonlySet<string> = new Set([
  ...PROPERTY_TYPES,
  ...CLASS_TYPES,
  V.Thing,
  V.Ontology,
  V.NamedIndividual,
  V.Restriction,
  `${OWL}AllDifferent`,
  `${RDFS}Datatype`,
]);
