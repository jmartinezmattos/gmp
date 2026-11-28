import { readFileSync } from "node:fs";
import { handlePublic } from "../server/public-handler.js";
import { renderPage } from "../.server/render.js";

export default async function handler(req, res) {
  try {
    return await handlePublic(req, res, {
      render: renderPage,
      template: readFileSync(
        new URL("../dist/index.html", import.meta.url),
        "utf8",
      ),
      apiBase: process.env.API_URL || process.env.VITE_API_URL,
      siteUrl: process.env.PUBLIC_SITE_URL,
      preview: process.env.VERCEL_ENV !== "production",
      ...(process.env.VITE_CATALOG_SOURCE === "static"
        ? {
            staticCatalog: async () =>
              JSON.parse(
                readFileSync(
                  new URL("../src/data/properties.json", import.meta.url),
                  "utf8",
                ),
              ),
          }
        : {}),
    });
  } catch (error) {
    console.error("GMP public rendering failed", {
      code: error?.code === "ENOENT" ? "TEMPLATE_NOT_FOUND" : "RENDER_ERROR",
    });
    res.writeHead(503, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    });
    res.end(
      '<!doctype html><html lang="es-UY"><title>GMP · Servicio no disponible</title><h1>El catálogo no está disponible.</h1><p>Intentá nuevamente en unos minutos o llamanos al <a href="tel:+59894163486">094 163 486</a>.</p></html>',
    );
  }
}
