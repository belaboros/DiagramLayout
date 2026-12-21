// The README as npm shows it (spec 0003, AC-4, FR-6). `npm run check:package` runs its example.
/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import readme from "../README.md?raw";

describe("edge-layouter README", () => {
  it("has an npm install command and an example", () => {
    expect(readme).toContain("npm install @diagram-layout/edge-layouter");
    expect(readme).toContain("```ts\n");
  });
});
