// `npm run check:release` (spec 0003, AC-1, FR-5): packs edge-layouter and diagram-editor, installs both package
// files into a blank Preact host outside the repo, type-checks the host against the shipped declarations, checks that
// there is one copy of Preact, and drags a shape in Chromium and WebKit, both in a Preact host and on a page that only
// calls `mount`. Run it after `npm ci`: Preact is then in npm's cache and the install needs no network.
import { equal, ok } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  chromium,
  webkit,
  type BrowserType,
  type Page,
} from "@playwright/test";
import { HOST_FILES, PAGES } from "./host.ts";

const ROOT = join(import.meta.dirname, "../../../..");
const LIBRARY = join(import.meta.dirname, "../..");
const EDITOR = "@diagram-layout/diagram-editor";
const LAYOUTER = "@diagram-layout/edge-layouter";
declare global {
  interface Window {
    /** The x of shape "a" after each change, written by the host (host.ts). */
    changes: number[];
  }
}

/** The page is made up: the browser gets every file from the host folder and nothing from the network. */
const ORIGIN = "http://example.test";

/** Runs a Node script, by default npm's own, as `npm run` started this check. */
function run(
  cwd: string,
  args: string[],
  script = process.env["npm_execpath"],
) {
  ok(script, "Start this check with `npm run check:release`");
  return execFileSync(process.execPath, [script, ...args], {
    cwd,
    encoding: "utf8",
  });
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

/**
 * Packs both libraries into the host folder and installs them there with Preact. `--prefer-offline`,
 * not `--offline`: `npm ci` caches only tarballs, not the registry metadata that resolving
 * `preact@<version>` needs, so a fresh CI runner has to fetch it once.
 */
function installPackages(host: string): void {
  const { version, devDependencies } = readJson(
    join(LIBRARY, "package.json"),
  ) as { version: string; devDependencies: Record<string, string> };
  const preact = `preact@${devDependencies["preact"] ?? ""}`;
  const manifest = { name: "host", private: true, type: "module" };
  writeFileSync(join(host, "package.json"), JSON.stringify(manifest));
  for (const lib of ["edge-layouter", "diagram-editor"])
    run(ROOT, ["pack", "-w", `libs/${lib}`, "--pack-destination", host]);
  const files = [LAYOUTER, EDITOR].map(
    (name) => `./${name.slice(1).replace("/", "-")}-${version}.tgz`,
  );
  run(host, ["install", "--prefer-offline", "--no-audit", preact, ...files]);
}

/** Exactly one copy of Preact, used by the host and the editor alike. */
function checkOnePreact(host: string): void {
  const copies = run(host, ["ls", "preact", "--all", "--parseable"])
    .split("\n")
    .filter((line) => line.endsWith("preact"));
  equal(new Set(copies).size, 1, `Preact copies: ${copies.join(", ")}`);
}

/** A host that doesn't use Layout Nodes doesn't get elkjs (spec 0007, AC-15). */
function checkNoElk(host: string): void {
  const installed = run(host, ["ls", "--all", "--parseable"]);
  ok(!installed.includes("elkjs"), "elkjs was installed without being used");
}

/** The TypeScript examples of the README as npm shows it (AC-4), as files of the host. */
function readmeExamples(host: string): Record<string, string> {
  const readme = readFileSync(
    join(host, "node_modules", EDITOR, "README.md"),
    "utf8",
  );
  const blocks = [...readme.matchAll(/```(tsx?)\n([\s\S]*?)```/g)];
  ok(blocks.length >= 2, "The README has no examples for mount and Preact");
  return Object.fromEntries(
    blocks.map(([, kind, code], at) => [
      `readme-${String(at)}.${kind ?? ""}`,
      code ?? "",
    ]),
  );
}

/**
 * Type-checks the host and the README's examples against the shipped declarations, without skipping them, and
 * writes their JavaScript.
 */
function compileHost(host: string): void {
  const files = { ...HOST_FILES, ...readmeExamples(host) };
  for (const [name, text] of Object.entries(files))
    writeFileSync(join(host, name), text);
  const compilerOptions = {
    target: "ES2023",
    lib: ["ES2023", "DOM", "DOM.Iterable"],
    module: "NodeNext",
    jsx: "react-jsx",
    jsxImportSource: "preact",
    strict: true,
    types: [],
  };
  const config = { compilerOptions, files: Object.keys(files) };
  writeFileSync(join(host, "tsconfig.json"), JSON.stringify(config));
  const compiler = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
  run(host, ["-p", "."], compiler);
}

/** Import map of the browser: every bare import of the packages and of Preact, to its installed file. */
function importMap(host: string): Record<string, string> {
  const preact = join(host, "node_modules/preact");
  const { exports } = readJson(join(preact, "package.json")) as {
    exports: Record<string, { default: string }>;
  };
  const imports: Record<string, string> = {};
  for (const entry of [".", "./hooks", "./jsx-runtime"])
    imports[join("preact", entry)] =
      `/node_modules/${join("preact", exports[entry]?.default ?? "")}`;
  for (const name of [EDITOR, LAYOUTER])
    imports[name] = `/node_modules/${name}/dist/index.js`;
  return imports;
}

function pageHtml(script: string, imports: Record<string, string>): string {
  return `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
    <style>body { margin: 0 } #app { width: 800px; height: 500px }</style>
    <script type="importmap">${JSON.stringify({ imports })}</script>
    <div id="app"></div><script type="module" src="/${script}"></script>`;
}

async function serve(page: Page, host: string, html: string): Promise<void> {
  await page.route("**/*", (route) => {
    const { pathname } = new URL(route.request().url());
    return pathname === "/"
      ? route.fulfill({ contentType: "text/html", body: html })
      : route.fulfill({ path: join(host, pathname) });
  });
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The box of shape "a" once the editor has fitted the diagram into the pane: the same in two frames. */
async function settledBox(page: Page): Promise<Box> {
  const shape = page.locator('[data-id="a"] rect').first();
  let last = "";
  for (let tries = 0; tries < 50; tries += 1) {
    const box = await shape.boundingBox();
    if (box && JSON.stringify(box) === last) return box;
    last = JSON.stringify(box);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(done)),
    );
  }
  throw new Error("Shape a does not settle");
}

/** Drags shape "a" by 60 px and expects one change, with the shape moved. */
async function dragShape(page: Page): Promise<void> {
  const box = await settledBox(page);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 40, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => window.changes.length > 0, null, {
    timeout: 5_000,
  });
  const moved = await page.evaluate(() => window.changes);
  equal(moved.length, 1, "One change per drag");
  ok(moved[0] !== undefined && moved[0] > 40, "Shape a has moved");
}

async function runPage(
  type: BrowserType,
  host: string,
  script: string,
): Promise<void> {
  const browser = await type.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) =>
      errors.push(`${request.url()} failed`),
    );
    await serve(page, host, pageHtml(script, importMap(host)));
    await page.goto(ORIGIN);
    await page
      .locator(".de-toolbar")
      .waitFor({ timeout: 10_000 })
      .catch((error: unknown) => {
        throw new Error(`No editor on ${script}: ${errors.join("; ")}`, {
          cause: error,
        });
      });
    await dragShape(page);
    equal(errors.length, 0, errors.join("\n"));
  } finally {
    await browser.close();
  }
}

const host = mkdtempSync(join(tmpdir(), "diagram-editor-release-"));
try {
  installPackages(host);
  console.log("Both package files installed outside the repo");
  checkOnePreact(host);
  checkNoElk(host);
  console.log("One copy of Preact");
  compileHost(host);
  console.log(
    "Host and README examples type-checked against the shipped declarations",
  );
  for (const type of [chromium, webkit])
    for (const script of PAGES) {
      await runPage(type, host, script);
      console.log(
        `${type.name()}: ${script} shows the diagram and drags a shape`,
      );
    }
} finally {
  rmSync(host, { recursive: true });
}
