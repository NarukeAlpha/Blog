import { expect, test } from "vitest";
import worker from "../apps/site/worker";

const ASSETS = { fetch: async (request: Request) => new Response(request.url) };

test.each(["alphadevahjin.com", "www.alphadevahjin.com"])("serves the homepage and redirects blog links on %s", async (host) => {
  const root = new Request(`https://${host}/`);
  const response = await worker.fetch(root, { ASSETS });
  expect(await response.text()).toBe(`https://${host}/home/`);
  for (const suffix of ["", "/article?ref=test", "//example.org/"]) {
    const redirect = await worker.fetch(new Request(`https://${host}/blog${suffix}`), { ASSETS });
    expect(redirect.status).toBe(301);
    expect(redirect.headers.get("location")).toBe(`https://blog.alphadevahjin.com${suffix || "/"}`);
  }
});

test.each(["https://blog.alphadevahjin.com/", "https://alphadevahjin.com/home/assets/style.css"])("preserves %s", async (url) => {
  expect(await (await worker.fetch(new Request(url), { ASSETS })).text()).toBe(url);
});
