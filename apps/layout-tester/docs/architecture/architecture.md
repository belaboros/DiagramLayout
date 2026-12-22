# layout-tester · Architecture

- **Last updated:** 2026-12-17
- **Reflects:** [spec 0001](../../../../docs/specs/0001-edge-layouter/plan.md) as built
- **Part of:** the system described in the [root architecture](../../../../docs/architecture/architecture.md)
- **Decisions:** [app ADRs](adr/README.md) · [root ADRs](../../../../docs/architecture/adr/README.md) · **Metrics:** [latest](metrics/latest.md)

> This document describes the inside of the layout-tester app as it is *now*. What the app reads and writes, and which libraries it uses, is declared at system level in the root [components.json](../../../../docs/architecture/components.json) and shown in the root architecture's system map; don't repeat it here, link to it. Components inside the app come from this folder's [components.json](components.json); the diagrams here must match it.

## 1. Purpose and scope

Lets a developer open a real diagram, lay out its edges, adjust it by hand and judge the result.

It does not save anything to disk, place shapes, or add, delete or reconnect shapes and edges. Computing routes belongs to the library `edge-layouter`, drawing and editing to `diagram-editor`.

## 2. Context

Who uses this app, and which shared datasets, libraries and external systems it touches.

```mermaid
flowchart LR
    user(["👤 Algorithm developer"])
    app["<b>layout-tester</b>"]
    files[("Local files<br/><i>draw.io diagrams, ontology layouts</i>")]
    drawio["draw.io"]
    user -- "uses in the browser" --> app
    app -- "reads" --> files
    drawio <-- "clipboard" --> app
    classDef system fill:#1f6feb,color:#fff,stroke:#1f6feb
    class app system
```

## 3. Components

An arrow `A --> B` means "A depends on B". No cycles.

```mermaid
flowchart TB
    api-contract["api-contract"]
    server["server"]
    ontology-import["ontology-import"]
    drawio-import["drawio-import"]
    app-shell["app-shell"]
    server --> api-contract
    app-shell --> api-contract
    app-shell --> ontology-import
    app-shell --> drawio-import
```

| Component | Responsibility (one sentence) | May depend on | Code location |
|-----------|-------------------------------|---------------|---------------|
| `api-contract` | Defines the HTTP routes and message types shared by server and browser. | – | `src/api-contract/` |
| `server` | Serves the user interface and read-only, sandboxed access to the files under the start folder. | `api-contract` | `src/server/` |
| `ontology-import` | Converts ontology layout files and their Turtle source into a neutral diagram with messages. | – | `src/ontology-import/` |
| `drawio-import` | Converts draw.io text into pages and neutral diagrams with messages. | – | `src/drawio-import/` |
| `app-shell` | Offers the file browser, page choice, messages, paste and copy messages around the embedded editor and its toolbar. | `api-contract`, `ontology-import`, `drawio-import` | `src/app-shell/` |

`app-shell` also uses the library `diagram-editor`: its `<Editor>` draws the toolbar (with the tester's Open… and file name as host items) and the canvas, and its `command` and `error` events become the tester's messages (spec 0003). `edge-layouter` is used by the tests only. Both importers use the diagram types of `diagram-editor`.

## 4. Coupling and modularity

<!-- coupling:begin (generated, do not edit) -->
```mermaid
flowchart LR
    api_contract["api-contract<br/>2·0·0"]
    server["server<br/>0·1·1"]
    ontology_import["ontology-import<br/>1·0·0"]
    drawio_import["drawio-import<br/>1·0·0"]
    app_shell["app-shell<br/>0·3·1"]
    app_shell -->|2| api_contract
    app_shell -->|1| drawio_import
    app_shell -->|1| ontology_import
    server -->|3| api_contract
```

_Node label: name, then Ca·Ce·I. Edge label: number of references. Red: boundary violation or cycle._
<!-- coupling:end -->

## 5. Key runtime flows

**Opening a file.** The server sends everything that belongs to a file in one answer, and a file that is missing beside a layout file comes as a reason, not as an error. The importers run in the browser. If anything fails, the open diagram stays.

```mermaid
sequenceDiagram
    actor user as Algorithm developer
    participant shell as app-shell
    participant server
    participant importer as ontology-import or drawio-import
    user->>shell: picks a file
    shell->>server: GET /api/file?path=…
    server->>server: checks that the real path is under the start folder
    server-->>shell: text, and for a layout the Turtle file and lower levels
    shell->>importer: the answer
    importer-->>shell: neutral diagram and messages
    shell-->>user: the diagram, fitted, with a new history
```

A draw.io text can hold several pages. `drawio-import` lists them without unpacking any; `app-shell` asks the user for one, and only that page is unpacked and converted. Opening something else answers an open question with "none".

**Pasting.** The browser gives `app-shell` the clipboard text, and `drawio-import` converts it like a file. The server takes no part.

**Copying.** The editor's Copy for Draw.io puts the selected shapes, or the whole diagram, on the clipboard as draw.io XML; `app-shell` turns the `command` event that tells the outcome into a message.

`src/main.ts` reads the settings and starts `server`, which also serves the built page (`dist/`).

## 6. Configuration

| Variable | Defined in | Purpose |
|----------|------------|---------|
| `LAYOUT_TESTER_PORT` | app `.env.example` | Port of the local server (default 5179) |
| `LAYOUT_TESTER_ROOT` | app `.env.example` | Start folder; only files under it can be read (default: the folder the command is started in) |
| `LAYOUT_TESTER_OPEN_BROWSER` | app `.env.example` | Whether to open the browser at the start (default true) |

## 7. Safety

| Risk | Protection |
|------|------------|
| Another computer or web page reaches the server | It listens only on `127.0.0.1`, checks the `Host` header and answers only `GET` |
| Files outside the start folder are read | `server` resolves the real path, also of symbolic links, and serves only listed file types |
| A diagram contains markup or links | Labels are read with `DOMParser` and shown as plain text, colours and fonts of draw.io files must match an allow-list, and a Content-Security-Policy blocks loads from elsewhere |
| A file is changed | There is no code that writes; `e2e/read-only.spec.ts` compares the folder before and after |
