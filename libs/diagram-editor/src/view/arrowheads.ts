import type { Arrowhead, EdgeLook } from "../model/diagram.ts";
import { arrowSize } from "../model/measures.ts";

/** Each in a box of 10 x 10 with its tip at (10, 5). */
const CLOSED_PATHS = {
  triangle: "M1 1 L10 5 L1 9 Z",
  diamond: "M0 5 L5 1.5 L10 5 L5 8.5 Z",
  circle: "M10 5 A4 4 0 1 1 2 5 A4 4 0 1 1 10 5 Z",
} as const;
const OPEN_PATH = "M1 1 L10 5 L1 9";
/** Hides the line behind a hollow arrowhead. */
const HOLLOW_FILL = "#ffffff";

export interface Marker {
  id: string;
  path: string;
  size: number;
  /** In units of the box, so that it is as wide as the line of the edge. */
  strokeWidth: number;
  fill: string;
  stroke: string;
}

type Drawn = Exclude<Arrowhead, "none">;

function pathAndFill(head: Drawn, color: string): [path: string, fill: string] {
  if (head === "arrow") return [OPEN_PATH, "none"];
  const isHollow = head.startsWith("hollow-");
  const kind = head.replace("hollow-", "") as keyof typeof CLOSED_PATHS;
  return [CLOSED_PATHS[kind], isHollow ? HOLLOW_FILL : color];
}

const keyOf = (head: Arrowhead, look: EdgeLook) =>
  `${head} ${String(look.strokeWidth)} ${look.stroke}`;

export interface Markers {
  list: Marker[];
  /** The value of `marker-start` or `marker-end`; undefined for none. */
  urlOf: (head: Arrowhead, look: EdgeLook) => string | undefined;
}

/** One marker per arrowhead, colour and width. `prefix` keeps the ids of several editors on a page apart. */
export function markersFor(
  looks: readonly EdgeLook[],
  prefix: string,
): Markers {
  const markers = new Map<string, Marker>();
  for (const look of looks)
    for (const head of [look.start, look.end]) {
      const key = keyOf(head, look);
      if (head === "none" || markers.has(key)) continue;
      const [path, fill] = pathAndFill(head, look.stroke);
      const size = arrowSize(look);
      const strokeWidth = (look.strokeWidth * 10) / size;
      const id = `${prefix}-arrow-${String(markers.size)}`;
      const { stroke } = look;
      markers.set(key, { id, path, size, strokeWidth, fill, stroke });
    }
  return {
    list: [...markers.values()],
    urlOf: (head, look) => {
      const marker = markers.get(keyOf(head, look));
      return marker && `url(#${marker.id})`;
    },
  };
}
