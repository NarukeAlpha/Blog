import { expect, test, vi } from "vitest";
import worker from "../apps/site/worker";

const ASSETS = { fetch: async (request: Request) => new Response(request.url) };

const projectRequest = new Request("https://blog.alphadevahjin.com/api/projects");

test("returns only selected public repository activity and caches the summary", async () => {
  const cache = { match: vi.fn().mockResolvedValue(undefined), put: vi.fn().mockResolvedValue(undefined) };
  vi.stubGlobal("caches", { default: cache });
  const now = new Date().toISOString();
  const older = "2023-04-01T00:00:00Z";
  const github = vi.fn(async (url: string) => {
    if (url.includes("/users/")) return Response.json([
      { name: "Blog", private: false },
      { name: "dots", private: true },
      { name: "Control", private: false },
      { name: "Other", private: false }
    ]);
    if (url.includes("/Blog/")) {
      return Response.json([{ commit: { committer: { date: now }, message: "not for the UI" } }], {
        headers: { link: '<https://api.github.com/commits?per_page=1&page=42>; rel="last"' }
      });
    }
    return Response.json(url.includes("since=") ? [] : [{ commit: { committer: { date: older } } }]);
  });
  vi.stubGlobal("fetch", github);
  const response = await worker.fetch(projectRequest, { ASSETS });
  expect(await response.json()).toEqual([
    { name: "Blog", url: "https://github.com/NarukeAlpha/Blog", commits: 42, lastCommit: now, status: "Active" },
    { name: "Control", url: "https://github.com/NarukeAlpha/Control", commits: 0, lastCommit: older, status: "Quiet" }
  ]);
  expect(response.headers.get("cache-control")).toContain("21600");
  cache.match.mockResolvedValue(cache.put.mock.calls[0][1]);
  expect((await worker.fetch(projectRequest, { ASSETS })).status).toBe(200);
  expect(github).toHaveBeenCalledTimes(4);
});

test("does not cache a GitHub error or report it as zero activity", async () => {
  const cache = { match: vi.fn().mockResolvedValue(undefined), put: vi.fn() };
  vi.stubGlobal("caches", { default: cache });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 403 })));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await worker.fetch(projectRequest, { ASSETS })).status).toBe(503);
  expect(cache.put).not.toHaveBeenCalled();
});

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
