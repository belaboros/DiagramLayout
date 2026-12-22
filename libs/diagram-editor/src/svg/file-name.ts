// The name of the SVG file an export downloads (spec 0006, FR-8).

const DEFAULT_NAME = "diagram.svg";

/** `diagram.svg` when the option is left out or blank; otherwise the option, with `.svg` added unless it ends in it. */
export function svgFileName(option: string | undefined): string {
  const name = option?.trim() ?? "";
  if (name === "") return DEFAULT_NAME;
  return name.toLowerCase().endsWith(".svg") ? name : `${name}.svg`;
}
