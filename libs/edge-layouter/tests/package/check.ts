// `npm run check:package` (AC-8): builds the package file, installs it in an empty project outside the repo,
// and runs the example of the README there: type-checked, in Node and in a browser.
import { deepStrictEqual, ok } from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const LIBRARY = join(import.meta.dirname, "../..");
const PACKAGE = "@diagram-layout/edge-layouter";
const EXPECTED = {
  "a-b": [
    [100, 20],
    [200, 20],
  ],
};
/** The page is made up: the browser gets every file from the project folder and nothing from the network. */
const ORIGIN = "http://example.test";

function runNode(args: string[], cwd: string): string {
  return execFileSync(process.execPath, args, { cwd, encoding: "utf8" });
}

function runNpm(args: string[], cwd: string): string {
  const npm = process.env["npm_execpath"];
  ok(npm, "Start this check with `npm run check:package`");
  return runNode([npm, ...args], cwd);
}

function installPackage(project: string): void {
  runNpm(["pack", "--pack-destination", project], LIBRARY);
  const { version } = JSON.parse(
    readFileSync(join(LIBRARY, "package.json"), "utf8"),
  ) as { version: string };
  const file = `diagram-layout-edge-layouter-${version}.tgz`;
  const manifest = { name: "example", private: true, type: "module" };
  writeFileSync(join(project, "package.json"), JSON.stringify(manifest));
  runNpm(["install", "--offline", "--no-audit", `./${file}`], project);
  const installed = join(project, "node_modules", PACKAGE);
  ok(existsSync(join(installed, "dist/index.d.ts")), "No type definitions");
  ok(!existsSync(join(installed, "src")), "The package contains the source");
}

/** Type-checks the first TypeScript example of the README and writes it as example.js. */
function compileExample(project: string): void {
  const readme = readFileSync(join(LIBRARY, "README.md"), "utf8");
  const example = readme.split("```ts\n")[1]?.split("```")[0];
  ok(example, "The README has no TypeScript example");
  writeFileSync(join(project, "example.ts"), example);
  const compilerOptions = {
    target: "ES2023",
    lib: ["ES2023", "DOM"],
    module: "NodeNext",
    strict: true,
    types: [],
  };
  const config = { compilerOptions, files: ["example.ts"] };
  writeFileSync(join(project, "tsconfig.json"), JSON.stringify(config));
  const compiler = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
  runNode([compiler, "-p", "."], project);
}

async function runInBrowser(project: string): Promise<string> {
  const imports = { [PACKAGE]: `/node_modules/${PACKAGE}/dist/index.js` };
  const page = `<script type="importmap">${JSON.stringify({ imports })}</script>
    <script type="module" src="/example.js"></script>`;
  const browser = await chromium.launch();
  try {
    const tab = await browser.newPage();
    const failure = new Promise<never>((_, reject) => {
      tab.on("pageerror", reject);
    });
    await tab.route("**/*", (route) => {
      const { pathname } = new URL(route.request().url());
      return pathname === "/"
        ? route.fulfill({ contentType: "text/html", body: page })
        : route.fulfill({ path: join(project, pathname) });
    });
    const message = tab.waitForEvent("console", { timeout: 10_000 });
    await tab.goto(ORIGIN);
    return (await Promise.race([message, failure])).text();
  } finally {
    await browser.close();
  }
}

const project = mkdtempSync(join(tmpdir(), "edge-layouter-package-"));
try {
  installPackage(project);
  console.log("Package file installed outside the repo");
  compileExample(project);
  console.log("Example type-checked");
  deepStrictEqual(JSON.parse(runNode(["example.js"], project)), EXPECTED);
  console.log("Example ran in Node");
  deepStrictEqual(JSON.parse(await runInBrowser(project)), EXPECTED);
  console.log("Example ran in a browser");
} finally {
  rmSync(project, { recursive: true });
}
