// The algorithms an application can choose from (ADR-1002).
import { centerToCenterImproved } from "./center-to-center-improved.ts";
import { centerToCenter } from "./center-to-center.ts";
import { LayoutInputError } from "./input.ts";
import { orthogonal } from "./orthogonal/index.ts";
import type { Algorithm, AlgorithmInfo } from "./types.ts";

/** The built-in algorithms are there from the start. */
const algorithms = new Map<string, Algorithm>([
  [centerToCenter.id, centerToCenter],
  [centerToCenterImproved.id, centerToCenterImproved],
  [orthogonal.id, orthogonal],
]);

/** Adds an algorithm to the list. Returns a function that removes it again. */
export function registerAlgorithm(algorithm: Algorithm): () => void {
  const { id } = algorithm;
  if (algorithms.has(id))
    throw new Error(`Algorithm "${id}" is already registered`);
  algorithms.set(id, algorithm);
  return () => {
    if (algorithms.get(id) === algorithm) algorithms.delete(id);
  };
}

/** The algorithms in the order they were registered; `name` is for users. */
export function listAlgorithms(): AlgorithmInfo[] {
  return [...algorithms.values()].map(({ id, name, rightAngled }) => ({
    id,
    name,
    ...(rightAngled && { rightAngled }),
  }));
}

export function algorithmOf(id: string): Algorithm {
  const algorithm = algorithms.get(id);
  if (!algorithm)
    throw new LayoutInputError(id, `Algorithm "${id}" is not registered`);
  return algorithm;
}
