// The page of the tester.
import { render } from "preact";
import { createClient } from "./api-client.ts";
import { App } from "./app.tsx";

const root = document.getElementById("app");
if (root) render(<App client={createClient()} />, root);
