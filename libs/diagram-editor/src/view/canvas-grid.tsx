import { CANVAS, PAINT } from "./look.ts";
import type { Viewport } from "./viewport.ts";

const LINES_PER_TILE = 4;
/** Lines closer together than this many screen pixels are left out. */
const MIN_DISTANCE = 4;

/** The pattern of grid lines behind the diagram, every fourth one stronger. */
export function CanvasGrid({
  id,
  viewport,
}: Readonly<{
  id: string;
  viewport: Viewport;
}>) {
  const { tx, ty, scale } = viewport;
  const step = CANVAS.gridStep;
  const tile = step * LINES_PER_TILE;
  const width = CANVAS.hairline / scale;
  const minor = [1, 2, 3].map((i) => {
    const at = String(i * step);
    return `M${at} 0V${String(tile)}M0 ${at}H${String(tile)}`;
  });
  return (
    <defs>
      <pattern
        id={id}
        width={tile}
        height={tile}
        patternUnits="userSpaceOnUse"
        patternTransform={transformOf({ tx, ty, scale })}
      >
        {step * scale >= MIN_DISTANCE ? (
          <path
            d={minor.join("")}
            style={{ stroke: PAINT.minorLine }}
            stroke-width={width}
          />
        ) : null}
        <path
          d={`M0 0V${String(tile)}M0 0H${String(tile)}`}
          style={{ stroke: PAINT.majorLine }}
          stroke-width={width}
        />
      </pattern>
    </defs>
  );
}

export const transformOf = ({ tx, ty, scale }: Viewport) =>
  `translate(${String(tx)} ${String(ty)}) scale(${String(scale)})`;
