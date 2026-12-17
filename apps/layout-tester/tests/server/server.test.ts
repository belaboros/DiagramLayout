import { spawnSync } from "node:child_process";
import { request } from "node:http";
import path from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { startServer, type RunningServer } from "../../src/server/index.ts";
import { link } from "../folder.ts";
import { folderWith } from "./support.ts";

const LAYOUT = "acme.owl.ttl.L3.json";

async function serve(
  files: Record<string, string>,
  ui: Record<string, string> = { "index.html": "<p>UI</p>" },
): Promise<RunningServer & { root: string }> {
  const root = folderWith(files);
  const server = await startServer({ root, uiDir: folderWith(ui), port: 0 });
  onTestFinished(() => server.close());
  return { ...server, root };
}

const get = async (url: string) => {
  const answer = await fetch(url);
  return { status: answer.status, body: (await answer.json()) as unknown };
};

/** Like fetch, but the path and the Host header go out as they are. */
const rawStatus = (port: number, target: string, host: string) =>
  new Promise<number | undefined>((resolve, reject) => {
    request(
      { host: "127.0.0.1", port, path: target, headers: { host } },
      (answer) => {
        answer.resume();
        resolve(answer.statusCode);
      },
    )
      .on("error", reject)
      .end();
  });

test("the list shows only folders and the supported files, folders first (AC-10)", async () => {
  const { url } = await serve({
    "b.drawio": "",
    "A.XML": "",
    "notes.txt": "",
    "data.json": "",
    "acme.owl.ttl": "",
    "acme.owl.ttl.L5.json": "",
    [LAYOUT]: "",
    "z-folder/x.drawio": "",
    "y.xml/x.txt": "",
    ".hidden/x.drawio": "",
  });
  expect(await get(`${url}api/list?folder=`)).toEqual({
    status: 200,
    body: {
      folder: "",
      entries: [
        { name: "y.xml", kind: "folder" },
        { name: "z-folder", kind: "folder" },
        { name: "A.XML", kind: "drawio" },
        { name: LAYOUT, kind: "ontology" },
        { name: "b.drawio", kind: "drawio" },
      ],
    },
  });
  expect(await get(`${url}api/list?folder=z-folder`)).toMatchObject({
    body: { entries: [{ name: "x.drawio", kind: "drawio" }] },
  });
});

test("the session names the start folder", async () => {
  const { url, root } = await serve({});
  expect((await get(`${url}api/session`)).body).toEqual({
    rootName: path.basename(root),
  });
});

test("a draw.io file is answered with its text, without a byte order mark", async () => {
  const { url } = await serve({ "sub/ä b.drawio": "\uFEFF<mxfile>ő</mxfile>" });
  const name = encodeURIComponent("sub/ä b.drawio");
  expect((await get(`${url}api/file?path=${name}`)).body).toEqual({
    kind: "drawio",
    path: "sub/ä b.drawio",
    text: "<mxfile>ő</mxfile>",
  });
});

test("a layout file comes with its .ttl and the files of the lower levels; a missing one is reported", async () => {
  const { url } = await serve({
    [`sub/${LAYOUT}`]: "three",
    "sub/acme.owl.ttl": "turtle",
    "sub/acme.owl.ttl.L1.json": "one",
    "sub/acme.owl.ttl.L4.json": "four",
  });
  expect((await get(`${url}api/file?path=sub/${LAYOUT}`)).body).toEqual({
    kind: "ontology",
    path: `sub/${LAYOUT}`,
    text: "three",
    level: 3,
    turtle: { name: "acme.owl.ttl", text: "turtle" },
    lowerLevels: [
      { name: "acme.owl.ttl.L1.json", text: "one" },
      { name: "acme.owl.ttl.L2.json", problem: "Not found" },
    ],
  });
});

test("a companion file outside the start folder is not read (AC-10)", async () => {
  const other = folderWith({ "secret.ttl": "secret" });
  const { url, root } = await serve({ "acme.owl.ttl.L1.json": "one" });
  link(root, "acme.owl.ttl", path.join(other, "secret.ttl"));
  const { body } = await get(`${url}api/file?path=acme.owl.ttl.L1.json`);
  expect(body).toMatchObject({
    turtle: { problem: "Path outside the start folder" },
    lowerLevels: [],
  });
  expect(JSON.stringify(body)).not.toContain("secret");
});

test("files outside the folder, other types and unknown routes are refused (AC-10)", async () => {
  const other = folderWith({ "secret.drawio": "secret" });
  const { url, root } = await serve({ "notes.txt": "", "acme.owl.ttl": "" });
  link(root, "link.drawio", path.join(other, "secret.drawio"));
  const status = async (target: string) => (await get(url + target)).status;
  expect(await status("api/file?path=../secret.drawio")).toBe(403);
  expect(
    await status(`api/file?path=${encodeURIComponent(other)}/secret.drawio`),
  ).toBe(403);
  expect(await status("api/file?path=link.drawio")).toBe(403);
  expect(await status("api/list?folder=..")).toBe(403);
  expect(await status("api/file?path=notes.txt")).toBe(400);
  expect(await status("api/file?path=acme.owl.ttl")).toBe(400);
  expect(await status("api/file")).toBe(400);
  expect(await status("api/file?path=missing.drawio")).toBe(404);
  expect(await status("api/other")).toBe(404);
});

test("only GET is answered (FR-28)", async () => {
  const { url } = await serve({ "a.drawio": "" });
  for (const method of ["POST", "PUT", "DELETE"]) {
    const answer = await fetch(`${url}api/file?path=a.drawio`, { method });
    expect(answer.status).toBe(405);
  }
});

test("the server listens only on this computer and checks the Host header (AC-34)", async () => {
  const { address, port } = await serve({});
  expect(address).toBe("127.0.0.1");
  expect(await rawStatus(port, "/", `127.0.0.1:${String(port)}`)).toBe(200);
  expect(await rawStatus(port, "/", `localhost:${String(port)}`)).toBe(200);
  for (const host of [
    "evil.example",
    `evil.example:${String(port)}`,
    "127.0.0.1",
  ])
    expect(await rawStatus(port, "/api/session", host)).toBe(421);
});

test("the user interface is served from its folder only, with headers that block external content (AC-34)", async () => {
  const { url, port } = await serve(
    {},
    { "index.html": "<p>UI</p>", "assets/a.js": "1" },
  );
  const page = await fetch(url);
  expect(await page.text()).toBe("<p>UI</p>");
  expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
  expect(page.headers.get("content-security-policy")).toContain(
    "default-src 'self'",
  );
  expect(page.headers.get("x-content-type-options")).toBe("nosniff");
  const script = await fetch(`${url}assets/a.js`);
  expect(script.headers.get("content-type")).toContain("text/javascript");
  const host = `localhost:${String(port)}`;
  for (const target of ["/../x", "/%2e%2e/x", "/..%2fx"])
    expect(await rawStatus(port, target, host)).toBeGreaterThanOrEqual(400);
  expect(await rawStatus(port, "/%zz", host)).toBe(400);
  expect(await rawStatus(port, "//", host)).toBe(200);
});

test("without a built user interface the answer says what to do", async () => {
  const root = folderWith({});
  const server = await startServer({
    root,
    uiDir: path.join(root, "none"),
    port: 0,
  });
  onTestFinished(() => server.close());
  expect(await get(server.url)).toMatchObject({
    status: 404,
    body: { error: expect.stringContaining("npm run build") as string },
  });
});

const start = (env: Record<string, string>) =>
  spawnSync(
    process.execPath,
    [path.join(import.meta.dirname, "../../src/main.ts")],
    {
      env: { LAYOUT_TESTER_OPEN_BROWSER: "false", ...env },
      encoding: "utf8",
      timeout: 10_000,
    },
  );

test("with its port in use, the tester doesn't start and says why", async () => {
  const { port, root } = await serve({});
  const { status, stderr } = start({
    LAYOUT_TESTER_PORT: String(port),
    LAYOUT_TESTER_ROOT: root,
  });
  expect(status).toBe(1);
  expect(stderr).toContain(`port ${String(port)} is already in use`);
  expect(stderr).toContain("LAYOUT_TESTER_PORT");
});

test("with a wrong setting, the tester doesn't start and names it", () => {
  const { status, stderr } = start({ LAYOUT_TESTER_PORT: "many" });
  expect(status).toBe(64);
  expect(stderr).toContain("LAYOUT_TESTER_PORT");
});
