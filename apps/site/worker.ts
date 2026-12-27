import { listProjects } from "./projects";

interface Environment {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

async function serveProjects(url: URL) {
  const cache = (caches as CacheStorage & { default: Cache }).default;
  const key = new Request(new URL("/api/projects", url));
  const cached = await cache.match(key).catch(() => undefined);
  if (cached) return cached;
  try {
    const response = Response.json(await listProjects(), {
      headers: { "Cache-Control": "public, max-age=21600" }
    });
    await cache.put(key, response.clone()).catch((error) => console.warn("Project cache write failed", error));
    return response;
  } catch (error) {
    console.error("Could not refresh public projects", error);
    return Response.json({ error: "Activity unavailable" }, { status: 503 });
  }
}

export default {
  fetch(request: Request, { ASSETS }: Environment) {
    const url = new URL(request.url);
    if (url.pathname === "/api/projects") {
      return request.method === "GET" ? serveProjects(url) : new Response(null, { status: 405 });
    }
    if (url.hostname === "alphadevahjin.com" || url.hostname === "www.alphadevahjin.com") {
      if (url.pathname === "/" || url.pathname === "/index.html") {
        url.pathname = "/home/";
        return ASSETS.fetch(new Request(url, request));
      }
      if (url.pathname === "/blog" || url.pathname.startsWith("/blog/")) {
        url.protocol = "https:";
        url.hostname = "blog.alphadevahjin.com";
        url.port = "";
        url.pathname = url.pathname.slice("/blog".length) || "/";
        return Response.redirect(url, 301);
      }
    }
    return ASSETS.fetch(request);
  }
};
