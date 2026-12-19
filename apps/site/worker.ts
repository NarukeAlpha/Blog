interface Environment {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  fetch(request: Request, { ASSETS }: Environment) {
    const url = new URL(request.url);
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
