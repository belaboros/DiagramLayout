// How edges are routed: the chosen algorithm, and whether its bends are rounded.
import {
  listAlgorithms,
  type LayoutOptions,
} from "@diagram-layout/edge-layouter";

/** Slightly rounded (spec 0007, FR-5; spec 0008, FR-7). */
export const BEND_RADIUS = 8;

/** The chosen algorithm, and the distance between parallel edges. */
export interface Routing extends Pick<
  LayoutOptions,
  "algorithm" | "parallelGap"
> {
  /** Keeps the bends of a right-angled algorithm sharp; by default they are rounded. */
  sharpBends?: boolean;
}

export const isRightAngled = ({ algorithm }: Routing) =>
  listAlgorithms().some(
    ({ id, rightAngled }) => id === algorithm && rightAngled,
  );

/** The radius of the bends of new routes; undefined for sharp ones. */
export const bendRadiusOf = (routing: Routing) =>
  isRightAngled(routing) && routing.sharpBends !== true
    ? BEND_RADIUS
    : undefined;
