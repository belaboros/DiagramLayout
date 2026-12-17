// Starts the tester: `tools/env/with-env.sh layout-tester -- npm start -w apps/layout-tester`.
// Exit codes: 64 for a wrong setting, 1 if the server can't start.
import { execFile } from "node:child_process";
import path from "node:path";
import { readSettings, startServer, type Settings } from "./server/index.ts";

const UI_DIR = path.join(import.meta.dirname, "../dist");

function stop(message: string, exitCode: number): never {
  console.error(`layout-tester: ${message}`);
  process.exit(exitCode);
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

function settingsOrStop(): Settings {
  try {
    return readSettings(process.env, process.cwd());
  } catch (error) {
    return stop(messageOf(error), 64);
  }
}

function whyNotStarted(error: unknown, port: number): string {
  const inUse =
    error instanceof Error && "code" in error && error.code === "EADDRINUSE";
  return inUse
    ? `port ${String(port)} is already in use; choose another one with LAYOUT_TESTER_PORT (0: any free port)`
    : messageOf(error);
}

const { root, port, openBrowser } = settingsOrStop();
try {
  const { url } = await startServer({ root, uiDir: UI_DIR, port });
  console.log(`layout-tester: ${url} shows the files in ${root}`);
  if (openBrowser && process.platform === "darwin")
    execFile("/usr/bin/open", [url]);
} catch (error) {
  stop(whyNotStarted(error, port), 1);
}
