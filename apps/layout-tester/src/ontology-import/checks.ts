// Checks of parsed JSON whose shape isn't known. Each gives the value, or undefined if it isn't as expected.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/codec/json.ts at 9c1f0ad (Apache 2.0).
import type { Box } from "@diagram-layout/diagram-editor";

export type JsonObject = Readonly<Record<string, unknown>>;

export const asObject = (value: unknown): JsonObject | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined;

export const asNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export const asTexts = (value: unknown): string[] | undefined =>
  Array.isArray(value) && value.every((one) => typeof one === "string")
    ? value
    : undefined;

export function asBox(value: unknown): Box | undefined {
  const json = asObject(value);
  const [x, y, w, h] = [json?.["x"], json?.["y"], json?.["w"], json?.["h"]].map(
    asNumber,
  );
  if (x === undefined || y === undefined) return undefined;
  if (w === undefined || h === undefined) return undefined;
  return { x, y, w, h };
}
