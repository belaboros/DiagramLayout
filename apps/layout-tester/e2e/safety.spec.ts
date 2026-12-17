// Nothing in a diagram is run or loaded, and the tester is only on this computer (AC-34).
import { expect, type Page } from "@playwright/test";
import { networkInterfaces } from "node:os";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import {
  box,
  IRI,
  layoutText,
  turtle,
} from "../tests/ontology-import/support.ts";
import { open, paste, test } from "./support.ts";

/** A domain that never exists. */
const ELSEWHERE = "https://elsewhere.invalid/image.png";
const RUN = "window.wasRun = true";
const MARKUP = `Safe<img src="${ELSEWHERE}" onerror="${RUN}"><script>${RUN}</script><svg onload="${RUN}"><image href="${ELSEWHERE}"/></svg><iframe src="${ELSEWHERE}"></iframe>`;
const URL_STYLE = `fillColor=url(${ELSEWHERE});strokeColor=url(${ELSEWHERE});fontColor=url(${ELSEWHERE});fontFamily=url(${ELSEWHERE});`;

const drawio = model(
  [
    vertex("a", { value: MARKUP, style: `html=1;${URL_STYLE}` }),
    vertex("b", {
      value: MARKUP,
      at: [300, 0, 100, 50],
      style: `html=1;shape=image;image=${ELSEWHERE};`,
    }),
    edge("e", "a b", { value: MARKUP, style: `html=1;${URL_STYLE}` }),
  ].join(""),
);

const ONTOLOGY = {
  "a.owl.ttl": turtle(
    `:a a owl:Class ; rdfs:label """<script>${RUN}</script><img src='${ELSEWHERE}' onerror='${RUN}'>""" .`,
  ),
  "a.owl.ttl.L1.json": layoutText(7, { nodes: { [`${IRI}a`]: box(0, 0) } }),
};

/** Notes every request of the page, also one that the browser then blocks. */
function requestsOf(page: Page): URL[] {
  const requests: URL[] = [];
  page.on("request", (request) => requests.push(new URL(request.url())));
  return requests;
}

async function expectSafe(page: Page, requests: readonly URL[]) {
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => "wasRun" in window)).toBe(false);
  const { origin } = new URL(page.url());
  expect(requests.length).toBeGreaterThan(0);
  for (const request of requests) expect(request.origin).toBe(origin);
  const loaders =
    ".diagram-editor :is(script, img, image, iframe, foreignObject)";
  await expect(page.locator(loaders)).toHaveCount(0);
}

test("markup in a draw.io file is not run and loads nothing (AC-34)", async ({
  page,
  tester,
}) => {
  const requests = requestsOf(page);
  await tester.start({ "a.drawio": drawio });
  await open(page, "a.drawio");
  await expect(page.locator(".diagram-editor .shape")).toHaveText([
    /^Safe/,
    /^Safe/,
  ]);
  // Not even as a colour, a font or a link.
  const { hostname } = new URL(ELSEWHERE);
  const drawing = await page.locator(".diagram-editor").innerHTML();
  expect(drawing).not.toContain(hostname);
  await expectSafe(page, requests);

  await paste(
    page,
    "",
    `<img src="${ELSEWHERE}" onerror="${RUN}"><p>${encodeURIComponent(drawio)}</p>`,
  );
  await expect(page.locator(".file-name")).toHaveText("Pasted diagram");
  await expectSafe(page, requests);
});

test("markup in an ontology is shown as text (AC-34)", async ({
  page,
  tester,
}) => {
  const requests = requestsOf(page);
  await tester.start(ONTOLOGY);
  await open(page, "a.owl.ttl.L1.json");
  await expect(page.locator(".diagram-editor .shape")).toContainText(
    `<script>${RUN}</script>`,
  );
  await expectSafe(page, requests);
});

test("the tester doesn't answer on another network address (AC-34)", async ({
  page,
  tester,
}) => {
  await tester.start({});
  const { port } = new URL(page.url());
  const others = Object.values(networkInterfaces())
    .flatMap((all) => all ?? [])
    .filter(({ family, internal }) => family === "IPv4" && !internal);
  for (const { address } of others)
    await expect(
      fetch(`http://${address}:${port}/`, {
        signal: AbortSignal.timeout(2000),
      }),
    ).rejects.toThrow();
  expect((await fetch(page.url())).status).toBe(200);
});
