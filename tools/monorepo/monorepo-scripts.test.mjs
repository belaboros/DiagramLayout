// The monorepo scripts create temporary files only under TMPDIR and clean up (spec 0005, AC-1 to AC-3; ADR-1011).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const REPO = path.resolve(import.meta.dirname, "../..");
const SYSTEM_MAP = "tools/monorepo/system-map.sh";
const NEW = "tools/monorepo/new.sh";
const DOC = "docs/architecture/architecture.md";
const BEGIN = "<!-- system-map:begin";

let work;
let copy;
let tmp;

/** Copies one file or folder of the repo to the same place in the throwaway copy. */
function copyFromRepo(relative) {
  fs.cpSync(path.join(REPO, relative), path.join(copy, relative), {
    recursive: true,
  });
}

/** What system-map.sh looks for: one components.json per app, and one folder per library. */
function copyUnits() {
  const { components, datasets } = JSON.parse(
    fs.readFileSync(path.join(REPO, "docs/architecture/components.json")),
  );
  for (const { kind, name } of components) {
    if (kind === "app")
      copyFromRepo(`apps/${name}/docs/architecture/components.json`);
    else fs.mkdirSync(path.join(copy, "libs", name), { recursive: true });
  }
  for (const { name } of datasets ?? [])
    copyFromRepo(`libs/contracts/${name}/README.md`);
}

/** Runs a script of the copy. `TMPDIR: undefined` in `env` removes the variable. */
function run(script, args = [], env = { TMPDIR: tmp }) {
  const result = spawnSync(path.join(copy, script), args, {
    cwd: copy,
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

/** Every folder and file under `root`, files with their contents. */
function snapshot(root) {
  const entries = fs.readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  });
  return Object.fromEntries(
    entries
      .map((entry) => {
        const file = path.join(entry.parentPath, entry.name);
        const content = entry.isFile()
          ? fs.readFileSync(file, "utf8")
          : "(folder)";
        return [path.relative(root, file), content];
      })
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function outdateBlock() {
  const doc = path.join(copy, DOC);
  const lines = fs.readFileSync(doc, "utf8").split("\n");
  const begin = lines.findIndex((line) => line.startsWith(BEGIN));
  lines.splice(begin + 1, 0, "outdated line");
  fs.writeFileSync(doc, lines.join("\n"));
}

/** Whether the folder used without TMPDIR (/tmp) can be written: not in the Claude Code sandbox. */
function systemTmpIsWritable() {
  for (const name of ["TMPDIR", "TMP", "TEMP"]) vi.stubEnv(name, undefined);
  try {
    fs.rmdirSync(fs.mkdtempSync(path.join(os.tmpdir(), "monorepo-scripts-")));
    return true;
  } catch {
    return false;
  } finally {
    vi.unstubAllEnvs();
  }
}

beforeEach(() => {
  work = fs.mkdtempSync(path.join(os.tmpdir(), "monorepo-scripts-"));
  copy = path.join(work, "copy");
  tmp = path.join(work, "tmp");
  fs.mkdirSync(tmp);
  [
    "tools/monorepo",
    ".gitignore",
    "docs/architecture/components.json",
    DOC,
  ].forEach(copyFromRepo);
  copyUnits();
});

afterEach(() => {
  fs.rmSync(work, { recursive: true, force: true });
});

describe("system-map.sh", () => {
  it("--check passes and leaves no temporary file behind", () => {
    expect(run(SYSTEM_MAP, ["--check"])).toEqual({
      status: 0,
      stdout: "system-map: ok\n",
      stderr: "",
    });
    expect(fs.readdirSync(tmp)).toEqual([]);
  });

  it("reports an outdated block with --check, and repairs it without", () => {
    const current = snapshot(copy);
    outdateBlock();

    const check = run(SYSTEM_MAP, ["--check"]);
    expect(check.status).toBe(1);
    expect(check.stderr).toContain("is out of date");
    expect(check.stderr).toContain("-outdated line");
    expect(fs.readdirSync(tmp)).toEqual([]);

    expect(run(SYSTEM_MAP).status).toBe(0);
    expect(snapshot(copy)).toEqual(current);
    expect(fs.readdirSync(tmp)).toEqual([]);
  });

  it.skipIf(!systemTmpIsWritable())("--check passes without TMPDIR", () => {
    expect(run(SYSTEM_MAP, ["--check"], { TMPDIR: undefined })).toEqual({
      status: 0,
      stdout: "system-map: ok\n",
      stderr: "",
    });
  });
});

describe("new.sh", () => {
  it("registers a new app, library and dataset", () => {
    const calls = [
      ["app", "new-app", "Tries the scaffolding"],
      ["lib", "new-lib", "Is used by nobody"],
      ["dataset", "new-data", "new-app", "ignore", "Numbers"],
    ];
    for (const args of calls) {
      const created = run(NEW, args);
      expect(created).toMatchObject({ status: 0, stderr: "" });
      expect(created.stdout).toContain(`registered ${args[0]} '${args[1]}'`);
    }

    const map = JSON.parse(
      fs.readFileSync(path.join(copy, "docs/architecture/components.json")),
    );
    expect(map.components).toContainEqual(
      expect.objectContaining({
        name: "new-app",
        kind: "app",
        writes: ["new-data"],
      }),
    );
    expect(map.components).toContainEqual(
      expect.objectContaining({ name: "new-lib", kind: "lib" }),
    );
    expect(map.datasets).toContainEqual(
      expect.objectContaining({ name: "new-data", owner: "new-app" }),
    );
    expect(run(SYSTEM_MAP, ["--check"]).status).toBe(0);
    expect(fs.readdirSync(tmp)).toEqual([]);
  });
});

describe("a TMPDIR that names a missing folder", () => {
  it.each([
    [SYSTEM_MAP, ["--check"]],
    [SYSTEM_MAP, []],
    [NEW, ["app", "new-app"]],
    [NEW, ["lib", "new-lib"]],
  ])("stops %s %j, names the folder and changes nothing", (script, args) => {
    outdateBlock(); // so that system-map.sh has something to change
    const before = snapshot(copy);
    const missing = path.join(work, "missing");

    const result = run(script, args, { TMPDIR: missing });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain(missing);
    expect(snapshot(copy)).toEqual(before);
  });
});

describe("the scripts in tools/", () => {
  it("give every mktemp call a path under ${TMPDIR:-/tmp}", () => {
    const offenders = fs
      .readdirSync(path.join(REPO, "tools"), { recursive: true })
      .filter((file) => /\.(sh|[cm]?[jt]s)$/.test(file))
      .filter((file) => !/\.test\.[cm]?[jt]s$/.test(file))
      .flatMap((file) =>
        fs
          .readFileSync(path.join(REPO, "tools", file), "utf8")
          .split("\n")
          .filter((line) => !/^\s*(#|\/\/)/.test(line))
          .flatMap((line) => line.match(/\bmktemp\b[^;|&]*/g) ?? [])
          .filter((call) => !call.includes('"${TMPDIR:-/tmp}/'))
          .map((call) => `${file}: ${call}`),
      );
    expect(offenders).toEqual([]);
  });
});
