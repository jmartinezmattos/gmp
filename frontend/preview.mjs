import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve, sep } from "node:path";
import { handlePublic } from "./server/public-handler.js";
import { renderPage } from "./.server/render.js";

const root = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const port = Number(process.env.PORT || 5176);
const api = process.env.LOCAL_API_URL || "http://127.0.0.1:8007";
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".woff2": "font/woff2",
};
const configuration = JSON.parse(
  await readFile(
    fileURLToPath(new URL("./vercel.json", import.meta.url)),
    "utf8",
  ),
);
const server = createServer(async (req, res) => {
  try {
    for (const group of configuration.routes.filter(
      (item) => item.src === "^/.*$" && item.headers,
    )) {
      for (const [key, value] of Object.entries(group.headers))
        res.setHeader(key, value);
    }
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname.startsWith("/api/")) {
      const headers = { ...req.headers };
      delete headers.host;
      const response = await fetch(api + url.pathname + url.search, {
        method: req.method,
        headers,
        ...(!["GET", "HEAD"].includes(req.method)
          ? { body: req, duplex: "half" }
          : {}),
      });
      const responseHeaders = Object.fromEntries(response.headers);
      delete responseHeaders["content-encoding"];
      delete responseHeaders["content-length"];
      res.writeHead(response.status, responseHeaders);
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const path = resolve(root, "." + decodeURIComponent(url.pathname));
    if (path !== root && !path.startsWith(root + sep)) {
      res.writeHead(404);
      res.end();
      return;
    }
    if (
      url.pathname === "/admin" ||
      (await stat(path).catch(() => null))?.isFile()
    ) {
      const file =
        url.pathname === "/admin" ? resolve(root, "index.html") : path;
      res.writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
        ...(url.pathname === "/admin"
          ? { "X-Robots-Tag": "noindex, nofollow" }
          : {}),
      });
      res.end(await readFile(file));
      return;
    }
    await handlePublic(req, res, {
      render: renderPage,
      template: await readFile(resolve(root, "index.html"), "utf8"),
      apiBase: api,
      siteUrl: process.env.PUBLIC_SITE_URL,
      preview: true,
    });
  } catch (error) {
    process.stderr.write(`Local preview: ${error.message}\n`);
    res.writeHead(503, { "Cache-Control": "no-store" });
    res.end("El servicio local no está disponible.");
  }
});
server.listen(port, "127.0.0.1", () =>
  process.stdout.write(`GMP local: http://127.0.0.1:${port}\n`),
);
