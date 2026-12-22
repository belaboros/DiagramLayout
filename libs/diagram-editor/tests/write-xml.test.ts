// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { writeXml } from "../src/xml/write-xml.ts";

const parsed = (xml: string) => {
  const document = new DOMParser().parseFromString(xml, "text/xml");
  expect(document.querySelector("parsererror")).toBeNull();
  return document.documentElement;
};

describe("writeXml", () => {
  it("writes an element without content as empty", () => {
    expect(writeXml({ tag: "a", attrs: { x: 1, y: "b" } })).toBe(
      '<a x="1" y="b"/>',
    );
  });

  it("writes text content, with markup kept as text", () => {
    const xml = writeXml({ tag: "text", text: "a < b & c ]]> d" });
    expect(xml).toBe("<text>a &lt; b &amp; c ]]&gt; d</text>");
    expect(parsed(xml).textContent).toBe("a < b & c ]]> d");
  });

  it("drops the control characters that XML can't hold", () => {
    const xml = writeXml({ tag: "text", text: "a\u0001b\u001fc" });
    expect(parsed(xml).textContent).toBe("abc");
  });

  it("writes text before the children", () => {
    const xml = writeXml({
      tag: "a",
      text: "t",
      children: [{ tag: "b" }],
    });
    expect(xml).toBe("<a>t<b/></a>");
  });

  it("keeps characters outside Latin-1", () => {
    expect(
      parsed(writeXml({ tag: "a", text: "Größe ≥ 1 😀" })).textContent,
    ).toBe("Größe ≥ 1 😀");
  });
});
