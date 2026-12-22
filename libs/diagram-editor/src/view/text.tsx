import type { Box, TextLine, TextPosition } from "../model/diagram.ts";
import { textPlaces, turnedText } from "./drawn.ts";
import { textAttrs } from "./look.ts";

interface TextBlockProps {
  lines: readonly TextLine[];
  box: Box;
  at: TextPosition;
  /** An outline in this colour keeps the text readable where it lies on a line. */
  halo?: string;
}

/** Lines of text one below the other at a place in a box. Markup in the text is shown as it is. */
export function TextBlock({ lines, box, at, halo }: Readonly<TextBlockProps>) {
  const { x, ys, anchor } = textPlaces(lines, box, at);
  return (
    <>
      {lines.map((line, i) => (
        <text
          key={i}
          x={x}
          y={ys[i]}
          text-anchor={anchor}
          dominant-baseline="central"
          stroke={halo}
          stroke-width={halo && 4}
          paint-order={halo && "stroke"}
          {...textAttrs(line)}
        >
          {line.text}
        </text>
      ))}
    </>
  );
}

/** Text that reads from the bottom to the top, around the centre of its box. */
export function TurnedTextBlock({ box, ...rest }: Readonly<TextBlockProps>) {
  const turned = turnedText(box);
  return (
    <g transform={turned.transform}>
      <TextBlock box={turned.box} {...rest} />
    </g>
  );
}
