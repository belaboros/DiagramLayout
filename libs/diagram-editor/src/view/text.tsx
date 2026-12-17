import type { Box, TextLine, TextPosition } from "../model/diagram.ts";
import { centreOf, TEXT_INSET } from "../model/measures.ts";
import { textAttrs } from "./look.ts";

const LINE_HEIGHT = 1.2;

interface TextBlockProps {
  lines: readonly TextLine[];
  box: Box;
  at: TextPosition;
  /** An outline in this colour keeps the text readable where it lies on a line. */
  halo?: string;
}

function topOf(at: TextPosition, { y, h }: Box, height: number): number {
  if (at === "middle") return y + (h - height) / 2;
  if (at === "bottom-left") return y + h - TEXT_INSET.y - height;
  return y + TEXT_INSET.y;
}

/** Lines of text one below the other at a place in a box. Markup in the text is shown as it is. */
export function TextBlock({ lines, box, at, halo }: Readonly<TextBlockProps>) {
  const heights = lines.map(({ font }) => font.size * LINE_HEIGHT);
  const isLeft = at === "top-left" || at === "bottom-left";
  const x = isLeft ? box.x + TEXT_INSET.x : centreOf(box)[0];
  const total = heights.reduce((sum, height) => sum + height, 0);
  const top = topOf(at, box, total);
  return (
    <>
      {lines.map((line, i) => {
        const above = heights.slice(0, i).reduce((sum, one) => sum + one, 0);
        return (
          <text
            key={i}
            x={x}
            y={top + above + (heights[i] ?? 0) / 2}
            text-anchor={isLeft ? "start" : "middle"}
            dominant-baseline="central"
            stroke={halo}
            stroke-width={halo && 4}
            paint-order={halo && "stroke"}
            {...textAttrs(line)}
          >
            {line.text}
          </text>
        );
      })}
    </>
  );
}

/** Text that reads from the bottom to the top, around the centre of its box. */
export function TurnedTextBlock({ box, ...rest }: Readonly<TextBlockProps>) {
  const [x, y] = centreOf(box);
  const turned = { x: x - box.h / 2, y: y - box.w / 2, w: box.h, h: box.w };
  return (
    <g transform={`rotate(-90 ${String(x)} ${String(y)})`}>
      <TextBlock box={turned} {...rest} />
    </g>
  );
}
