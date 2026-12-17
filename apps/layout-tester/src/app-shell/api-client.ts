import {
  API,
  type ErrorResponse,
  type FileResponse,
  type ListResponse,
  type SessionInfo,
} from "../api-contract/index.ts";

/** The requests to the server. They fail with a message for the user. */
export interface ApiClient {
  session: () => Promise<SessionInfo>;
  list: (folder: string) => Promise<ListResponse>;
  file: (path: string) => Promise<FileResponse>;
}

async function failureOf(response: Response): Promise<Error> {
  const status = `The server answered with status ${String(response.status)}`;
  try {
    const body = (await response.json()) as Partial<ErrorResponse>;
    return new Error(body.error ?? status);
  } catch {
    return new Error(status);
  }
}

async function get(
  route: string,
  query: Record<string, string> = {},
): Promise<unknown> {
  const parameters = new URLSearchParams(query).toString();
  const response = await fetch(parameters ? `${route}?${parameters}` : route);
  if (!response.ok) throw await failureOf(response);
  return response.json();
}

// The server is part of this app and shares the types, so its answers are not checked again.
export const createClient = (): ApiClient => ({
  session: () => get(API.session) as Promise<SessionInfo>,
  list: (folder) => get(API.list, { folder }) as Promise<ListResponse>,
  file: (path) => get(API.file, { path }) as Promise<FileResponse>,
});
