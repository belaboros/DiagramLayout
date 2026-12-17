// The local server: it listens only on this computer, answers only GET, and checks the Host header, so that a
// web page can't reach it through a name of its own that points to this computer.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/server/http.ts and static.ts at 9c1f0ad (Apache 2.0).
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import type { ErrorResponse } from "../api-contract/index.ts";
import { RequestError } from "./request-error.ts";
import { answerApi } from "./routes.ts";
import { isFolder, openSandbox, type Sandbox } from "./sandbox.ts";

const HOST = "127.0.0.1";

const JSON_TYPE = "application/json; charset=utf-8";
const CONTENT_TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".svg", "image/svg+xml"],
]);

/** Nothing is loaded from elsewhere, whatever an opened diagram contains, and no other site can embed the page. */
const HEADERS = {
  "content-security-policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; " +
    "base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "cross-origin-resource-policy": "same-origin",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "cache-control": "no-store",
};

export interface ServerOptions {
  /** The start folder. */
  root: string;
  /** The folder of the built user interface. */
  uiDir: string;
  /** 0: any free port. */
  port: number;
}

export interface RunningServer {
  address: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

interface Answer {
  status: number;
  type: string;
  body: string | Buffer;
}

function decoded(pathname: string): string {
  try {
    return decodeURIComponent(pathname).replace(/^\/+/, "");
  } catch {
    throw new RequestError(400, "Invalid path");
  }
}

async function uiFile(
  ui: Sandbox | undefined,
  pathname: string,
): Promise<Answer> {
  if (!ui)
    throw new RequestError(
      404,
      "The user interface is not built: npm run build -w apps/layout-tester",
    );
  const file = decoded(pathname) || "index.html";
  const type = CONTENT_TYPES.get(path.extname(file));
  if (!type) throw new RequestError(404, "Not found");
  return { status: 200, type, body: await ui.read(file) };
}

const json = (status: number, body: unknown): Answer => ({
  status,
  type: JSON_TYPE,
  body: JSON.stringify(body),
});

function failure(error: unknown): Answer {
  const known = error instanceof RequestError ? error : undefined;
  const body: ErrorResponse = { error: known?.message ?? "Internal error" };
  return json(known?.status ?? 500, body);
}

const isOwnHost = ({ headers }: IncomingMessage, port: number) =>
  [HOST, "localhost"].some(
    (name) => headers.host === `${name}:${String(port)}`,
  );

function send(response: ServerResponse, { status, type, body }: Answer) {
  response.writeHead(status, { ...HEADERS, "content-type": type });
  response.end(body);
}

const listen = (server: ReturnType<typeof createServer>, port: number) =>
  new Promise<AddressInfo>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => {
      resolve(server.address() as AddressInfo);
    });
  });

/** Rejects if the port is in use. */
export async function startServer(
  options: ServerOptions,
): Promise<RunningServer> {
  const files = openSandbox(options.root);
  const ui = isFolder(options.uiDir) ? openSandbox(options.uiDir) : undefined;

  const answer = async (request: IncomingMessage): Promise<Answer> => {
    if (!isOwnHost(request, port))
      throw new RequestError(421, "Unknown host name");
    if (request.method !== "GET")
      throw new RequestError(405, "Only GET is allowed");
    // Not `new URL`: it would fail for "//", and would resolve "..".
    const [pathname = "/", query] = (request.url ?? "/").split("?", 2);
    if (!pathname.startsWith("/api/")) return uiFile(ui, pathname);
    return json(
      200,
      await answerApi(files, pathname, new URLSearchParams(query)),
    );
  };

  const server = createServer((request, response) => {
    void answer(request)
      .catch(failure)
      .then((result) => {
        send(response, result);
      });
  });
  const { address, port } = await listen(server, options.port);
  return {
    address,
    port,
    url: `http://${HOST}:${String(port)}/`,
    close: () =>
      new Promise((done) => {
        server.close(() => {
          done();
        });
        server.closeAllConnections();
      }),
  };
}
