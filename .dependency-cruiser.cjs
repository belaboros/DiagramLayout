// js-ts boundaries and cycles (ADR-1004). The rules are built from the components.json files at both
// levels each time this file loads: change components.json, never the rules.
const { buildRules } = require("./tools/quality/js-ts/boundary-rules.cjs");

module.exports = {
  forbidden: buildRules(process.cwd()),
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(dist|coverage)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".mjs", ".cjs"],
      exportsFields: ["exports"],
      // `source` first: an import of a workspace library resolves to its source (ADR-1002).
      conditionNames: [
        "source",
        "import",
        "require",
        "node",
        "default",
        "types",
      ],
    },
  },
};
