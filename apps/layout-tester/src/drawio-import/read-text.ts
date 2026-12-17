// The text of a draw.io file, or what draw.io puts on the clipboard, to its pages. DOMParser runs and loads
// nothing.

/** One page of a draw.io file. */
export interface DrawioPage {
  name: string;
  /** The `mxGraphModel` of the page. Fails with the reason if the page is damaged. */
  model: () => Promise<Element>;
}

/** Of an unpacked page, so that a small file can't fill the memory. */
const MAX_MEGABYTES = 50;
const BYTES_PER_MEGABYTE = 1024 * 1024;

const START_OF_DRAWIO = /^(?:<mxfile|<mxGraphModel)[\s/>]/;
const START_OF_ENCODED = /^%3C/i;
/** What may come before the first element of an XML file. */
const XML_HEADER = /^<\?[^>]*\?>|^<!--[\s\S]*?-->/;

const isDrawio = (text: string) => START_OF_DRAWIO.test(text);

function withoutHeader(text: string): string {
  let rest = text.replace(/^\uFEFF/, "").trim();
  while (XML_HEADER.test(rest)) rest = rest.replace(XML_HEADER, "").trim();
  return rest;
}

function decoded(text: string): string {
  if (!START_OF_ENCODED.test(text)) return text;
  try {
    return withoutHeader(decodeURIComponent(text));
  } catch {
    throw new Error("The URL-encoded text is damaged");
  }
}

/** The XML in a text: raw, URL-encoded, or one of both as the text of an HTML page. */
function drawioXml(text: string): string {
  const plain = decoded(withoutHeader(text));
  if (isDrawio(plain)) return plain;
  const html = new DOMParser().parseFromString(text, "text/html");
  const inHtml = decoded(withoutHeader(html.body.textContent));
  if (isDrawio(inHtml)) return inHtml;
  throw new Error("This isn't a draw.io diagram");
}

/** The root element; undefined if the XML is damaged. */
function parseXml(xml: string): Element | undefined {
  const parsed = new DOMParser().parseFromString(xml, "text/xml");
  return parsed.querySelector("parsererror")
    ? undefined
    : parsed.documentElement;
}

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const { readable, writable } = new DecompressionStream("deflate-raw");
  const writer = writable.getWriter();
  // Reading reports the same failure.
  const ignore = () => undefined;
  writer.write(bytes).catch(ignore);
  writer.close().catch(ignore);
  const reader = readable.getReader();
  const decoder = new TextDecoder();
  let [text, size] = ["", 0];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_MEGABYTES * BYTES_PER_MEGABYTE) {
      reader.cancel().catch(ignore);
      throw new RangeError(
        `is larger than ${String(MAX_MEGABYTES)} MB when it is unpacked`,
      );
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** draw.io URL-encodes a page, deflates it and writes it as base64. */
async function unpack(packed: string): Promise<Element | undefined> {
  const bytes = Uint8Array.from(atob(packed), (one) => one.charCodeAt(0));
  return parseXml(decodeURIComponent(await inflate(bytes)));
}

async function unpackPage(name: string, packed: string): Promise<Element> {
  let model: Element | undefined;
  try {
    model = await unpack(packed);
  } catch (error) {
    const reason =
      error instanceof RangeError
        ? error.message
        : "is damaged and can't be unpacked";
    throw new Error(`The page ${name} ${reason}`, { cause: error });
  }
  if (model?.tagName !== "mxGraphModel")
    throw new Error(`The page ${name} is damaged`);
  return model;
}

function pageOf(diagram: Element, index: number): DrawioPage {
  const name = diagram.getAttribute("name") ?? "";
  const shownName = name || `Page-${String(index + 1)}`;
  const model = diagram.querySelector(":scope > mxGraphModel");
  const packed = diagram.textContent.trim();
  return {
    name: shownName,
    model: () => {
      if (model) return Promise.resolve(model);
      // draw.io writes a page that was never edited without a model.
      if (!packed)
        return Promise.resolve(
          diagram.ownerDocument.createElement("mxGraphModel"),
        );
      return unpackPage(shownName, packed);
    },
  };
}

/** The pages of a draw.io text, at least one. Fails with the reason if it can't be read. */
export function readPages(text: string): DrawioPage[] {
  const root = parseXml(drawioXml(text));
  if (!root) throw new Error("The XML is damaged");
  if (root.tagName === "mxGraphModel")
    return [{ name: "Page-1", model: () => Promise.resolve(root) }];
  const pages = Array.from(root.children)
    .filter(({ tagName }) => tagName === "diagram")
    .map(pageOf);
  if (pages.length === 0) throw new Error("The draw.io file has no pages");
  return pages;
}
