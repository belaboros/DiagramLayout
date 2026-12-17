import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import rules from "./boundary-rules.cjs";

const { buildRules, globToRegex } = rules;

describe("globToRegex", () => {
  it.each([
    ["apps/a/**", "apps/a/src/deep/x.ts", true],
    ["apps/a/**", "apps/ab/src/x.ts", false],
    ["libs/a/src/index.ts", "libs/a/src/index.ts", true],
    ["libs/a/src/index.ts", "libs/a/src/index.tsx", false],
    ["libs/*/x.ts", "libs/a/b/x.ts", false],
  ])("%s on %s is %s", (glob, file, expected) => {
    expect(new RegExp(globToRegex(glob)).test(file)).toBe(expected);
  });
});

describe("buildRules", () => {
  let root;
  const write = (file, components) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, JSON.stringify({ components }));
  };

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "boundary-rules-"));
  });
  afterEach(() => {
    fs.rmSync(root, { recursive: true });
  });

  it("builds rules for both levels from the components.json files", () => {
    write("docs/architecture/components.json", [
      {
        name: "tester",
        kind: "app",
        paths: ["apps/tester/**"],
        mayDependOn: ["shapes"],
      },
      {
        name: "shapes",
        kind: "lib",
        paths: ["libs/shapes/**"],
        public: ["libs/shapes/src/index.ts"],
      },
      { name: "extra", kind: "lib", paths: ["libs/extra/**"], public: [] },
    ]);
    write("apps/tester/docs/architecture/components.json", [
      { name: "server", paths: ["apps/tester/src/server/**"] },
      { name: "ui", paths: ["apps/tester/src/ui/**"], mayDependOn: ["server"] },
    ]);

    const names = buildRules(root).map((rule) => rule.name);

    expect(names).toEqual(
      expect.arrayContaining([
        "no-circular",
        "no-app-to-other-app",
        "no-lib-to-app",
        "no-import-from-tools",
        "system:tester->shapes:public-only",
        "system:tester->extra",
        "system:shapes->extra",
        "app:tester:server->ui",
      ]),
    );
    expect(names).not.toContain("app:tester:ui->server");
  });
});
