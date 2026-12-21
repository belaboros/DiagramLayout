// AC-3 "no stored npm token" (spec 0003, FR-4; ADR-1010; task F2): no workflow reads an npm token secret, except
// the publish job of release.yml, which reads the one-time bootstrap secret and uses it only when it is set.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(import.meta.dirname, "../../.github/workflows");
const BOOTSTRAP = "NPM_BOOTSTRAP_TOKEN";
const workflows = readdirSync(DIR)
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => ({ file, text: readFileSync(join(DIR, file), "utf8") }));
const release = workflows.find(({ file }) => file === "release.yml").text;

/** Names of every `secrets.X` (or `secrets['X']`) a workflow reads. */
function secretsOf(text) {
  const names = [
    ...text.matchAll(/secrets\s*(?:\.\s*([\w-]+)|\[\s*['"]([\w-]+)['"]\s*\])/g),
  ];
  return names.map((match) => match[1] ?? match[2]);
}

/** The text of one job: from `  <name>:` to the next job or the end. */
function job(text, name) {
  const start = text.indexOf(`\n  ${name}:\n`);
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? rest : rest.slice(0, next + 1);
}

describe("npm tokens in the workflows", () => {
  it("no workflow reads an npm token secret but the bootstrap one", () => {
    const npmSecrets = workflows.flatMap(({ file, text }) =>
      secretsOf(text)
        .filter((name) => /npm|node_auth|token/i.test(name))
        .filter((name) => name !== "GITHUB_TOKEN")
        .map((name) => `${file}: ${name}`),
    );
    expect(
      npmSecrets.filter((entry) => entry !== `release.yml: ${BOOTSTRAP}`),
    ).toEqual([]);
  });

  it("only the publish job reads the bootstrap secret", () => {
    const publish = job(release, "publish");
    const count = (text) =>
      secretsOf(text).filter((n) => n === BOOTSTRAP).length;
    expect(count(publish)).toBeGreaterThan(0);
    expect(count(release)).toBe(count(publish));
  });

  it("never sets NODE_AUTH_TOKEN straight from a secret", () => {
    expect(release).not.toMatch(/NODE_AUTH_TOKEN:\s*\$\{\{\s*secrets/);
    for (const { text } of workflows) {
      expect(text).not.toMatch(/_authToken\s*=/);
    }
  });

  it("uses the bootstrap token only when the secret is set", () => {
    const uses = release.match(/export NODE_AUTH_TOKEN="[^"]*"/g) ?? [];
    expect(uses).toHaveLength(2);
    for (const line of uses) {
      expect(release).toContain(
        `if [ -n "$BOOTSTRAP_TOKEN" ]; then ${line.trim()}; fi`,
      );
    }
  });
});
