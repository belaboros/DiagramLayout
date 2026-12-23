# layout-tester

Lets a developer open a real diagram, lay out its edges, adjust it by hand and judge the result.

| | |
|---|---|
| **Kind** | application in the monorepo ([system architecture](../../docs/architecture/architecture.md)) |
| **Instructions for Claude** | [CLAUDE.md](CLAUDE.md) (adds to the root [CLAUDE.md](../../CLAUDE.md)) |
| **Architecture** | [docs/architecture/architecture.md](docs/architecture/architecture.md) · [ADRs](docs/architecture/adr/README.md) |
| **Specs** | [docs/specs/](docs/specs/README.md) (specs that concern this app only) |
| **Environment** | [.env.example](.env.example), layered over the root [.env.example](../../.env.example) |

## Run

```bash
./10_run_DiagramLayout.sh [<start folder>]    # from the root of the repo; installs the packages the first time
```

Or without the script:

```bash
cp apps/layout-tester/.env.example apps/layout-tester/.env    # optional: every variable has a default
tools/env/with-env.sh layout-tester -- npm start -w apps/layout-tester
LAYOUT_TESTER_ROOT=~/diagrams tools/env/with-env.sh layout-tester -- npm start -w apps/layout-tester    # another start folder
```

This builds the page, starts a server that only this computer can reach, and opens the browser (on macOS; elsewhere open the printed address). The tester reads files under the start folder and never changes them. Ctrl+C stops it. If port 5179 is in use, set `LAYOUT_TESTER_PORT` to another one in the same way.

## Use

- **Open…** lists the draw.io files (`.drawio`, `.xml`) and ontology layouts (`*.owl.ttl.L1.json` to `L4.json`) under the start folder. Names and colours of an ontology come from the `.ttl` beside the layout.
- **Cmd/Ctrl+V** shows shapes copied in draw.io, or draw.io XML, instead of the open diagram.
- **Layout Nodes** arranges all shapes in layers with ELK and routes the edges with right angles; **▾** chooses the direction, the bends, and whether the content of frames and grids is arranged too.
- **Layout Edges** lays out all edges except those inside a frame; **▾** chooses the algorithm: straight lines, or right-angled ones around the shapes with "Orthogonal". Opening a diagram changes no edge.
- **Copy for Draw.io** copies the selected shapes and the edges between them, or the whole diagram if nothing is selected.
- Mouse and keys in the diagram: [README of diagram-editor](../../libs/diagram-editor/README.md#mouse-and-keys).

Tests: [CLAUDE.md](CLAUDE.md) lists the commands.
