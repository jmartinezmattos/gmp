// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { handlePublic } from "../server/public-handler.js";
import { renderPage } from "./entry-server.jsx";

const property = {
  id: "GMP-001",
  reference: "GMP-001",
  title: "Casa de prueba",
  location: "La Paz, Canelones",
  operation: "Venta",
  kind: "Casa",
  price: "90000.00",
  currency: "USD",
  bedrooms: 2,
  bathrooms: 1,
  area: 80,
  image: "/images/property-placeholder.svg",
  images: [],
  published: true,
  description: "Descripción real de prueba.",
  sourceDetails: [],
  availability: "Disponible",
};
const template =
  '<!doctype html><html><head><title>GMP</title><meta name="description" content="General" /></head><body><div id="root"></div></body></html>';
beforeEach(() =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url) => ({
      ok: true,
      json: async () =>
        url.endsWith("/api/catalog")
          ? [property]
          : url.includes("/api/properties/")
            ? property
            : { leadsEnabled: false, retentionDays: 90 },
    })),
  ),
);
async function response(path, overrides = {}) {
  const req = { url: path, method: "GET", headers: { host: "localhost:5176" } };
  const res = { writeHead: vi.fn(), end: vi.fn() };
  await handlePublic(req, res, {
    render: renderPage,
    template,
    apiBase: "http://localhost:8007",
    ...overrides,
  });
  return res;
}
it("entrega ficha y metadatos propios sin depender del JavaScript", async () => {
  const res = await response("/propiedades/GMP-001/casa-de-prueba");
  expect(res.writeHead.mock.calls[0][0]).toBe(200);
  const html = res.end.mock.calls[0][0];
  expect(html).toContain("Descripción real de prueba.");
  expect(html).toContain("<h1>Casa de prueba</h1>");
  expect(html).toContain('property="og:title"');
  expect(html).toContain('data-ssr="true"');
  expect(html).not.toContain('rel="canonical"');
  expect(html).toContain('content="noindex, follow"');
});
it("redirecciona enlaces previos y no inventa sitemap sin dominio configurado", async () => {
  const legacy = await response("/?propiedad=GMP-001&beds=2");
  expect(legacy.writeHead.mock.calls[0]).toEqual([
    308,
    expect.objectContaining({
      Location: "/propiedades/GMP-001/casa-de-prueba?beds=2",
    }),
  ]);
  const sitemap = await response("/sitemap.xml");
  expect(sitemap.writeHead.mock.calls[0][0]).toBe(404);
  const configured = await response("/sitemap.xml", {
    siteUrl: "https://example.test",
  });
  expect(configured.writeHead.mock.calls[0][0]).toBe(200);
  expect(configured.end.mock.calls[0][0]).toContain(
    "https://example.test/propiedades/GMP-001/casa-de-prueba",
  );
});
it("API caída produce 503 sin recurrir al inventario estático", async () => {
  fetch.mockRejectedValue(new Error("Catálogo no disponible"));
  const res = await response("/");
  expect(res.writeHead.mock.calls[0][0]).toBe(503);
  expect(res.end.mock.calls[0][0]).toContain("Catálogo no disponible");
  expect(res.end.mock.calls[0][0]).not.toContain("Casa de prueba");
});
it("publica títulos locales y canonical para enlaces de seguimiento", async () => {
  const options = { siteUrl: "https://www.gmp.uy" };
  const home = await response("/?utm_source=google", options);
  const html = home.end.mock.calls[0][0];
  expect(html).toContain("<title>GMP | Gonzalo Martinez Propiedades</title>");
  expect(html).toContain('content="index, follow"');
  expect(html).toContain('rel="canonical" href="https://www.gmp.uy/"');
  const filtered = await response("/?beds=2&utm_source=google", options);
  expect(filtered.end.mock.calls[0][0]).toContain('content="noindex, follow"');
  const detail = await response("/propiedades/GMP-001/casa-de-prueba", options);
  expect(detail.end.mock.calls[0][0]).toContain(
    "Casa de prueba en La Paz | GMP",
  );
});
it("referencias y zonas inexistentes dan 404", async () => {
  fetch.mockImplementation(async (url) =>
    url.includes("/api/properties/")
      ? { ok: false, status: 404 }
      : {
          ok: true,
          json: async () =>
            url.endsWith("/api/catalog") ? [property] : { leadsEnabled: false },
        },
  );
  expect(
    (await response("/propiedades/missing/casa")).writeHead.mock.calls[0][0],
  ).toBe(404);
  expect((await response("/zonas/no-existe")).writeHead.mock.calls[0][0]).toBe(
    404,
  );
});

it("no ofrece el panel administrativo desde el sitio público", async () => {
  const home = await response("/");
  expect(home.end.mock.calls[0][0]).not.toContain('href="/admin"');
  const oldAdmin = await response("/admin");
  expect(oldAdmin.writeHead.mock.calls[0][0]).toBe(404);
});
