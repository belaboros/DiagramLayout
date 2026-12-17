import { afterEach, expect, test, vi } from "vitest";
import { createClient } from "../../src/app-shell/api-client.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

const answerWith = (status: number, body: string) => {
  const fetched = vi.fn(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal("fetch", fetched);
  return fetched;
};

test("names go into the address encoded", async () => {
  const fetched = answerWith(200, '{"folder":"a & b","entries":[]}');
  expect(await createClient().list("a & b")).toEqual({
    folder: "a & b",
    entries: [],
  });
  expect(fetched).toHaveBeenCalledWith("/api/list?folder=a+%26+b");
});

test("the reason of the server becomes the error", async () => {
  answerWith(404, '{"error":"Not found"}');
  await expect(createClient().file("x.drawio")).rejects.toThrow("Not found");
  answerWith(500, "<html>");
  await expect(createClient().session()).rejects.toThrow("500");
});
