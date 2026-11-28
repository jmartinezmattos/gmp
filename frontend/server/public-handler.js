import {
  locality,
  propertyKey,
  propertyPath,
  readRoute,
  slug,
} from "../src/property-utils.js";

const escapeHtml = (value = "") =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const json = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
const brand = "GMP | Gonzalo Martínez Propiedades";

function configuredSite(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
      ? url.origin
      : "";
  } catch {
    return "";
  }
}

async function getJson(api, path) {
  const response = await fetch(`${api}${path}`, {
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok)
    throw Object.assign(
      new Error(
        response.status === 404
          ? "Esta propiedad no está disponible."
          : "No pudimos consultar el catálogo. Intentá nuevamente.",
      ),
      { status: response.status === 404 ? 404 : 503 },
    );
  return response.json();
}

export async function handlePublic(
  req,
  res,
  { render, template, apiBase, siteUrl = "", preview = false, staticCatalog },
) {
  const canonicalOrigin = configuredSite(siteUrl);
  const host = req.headers.host || "localhost";
  const localHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const ownHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  const origin =
    canonicalOrigin ||
    (localHost
      ? `http://${host}`
      : ownHost && /^[\w.-]+$/.test(ownHost)
        ? `https://${ownHost}`
        : "https://gmp-frontend-omega.vercel.app");
  const incoming = new URL(req.url, origin);
  const path = incoming.searchParams.get("path") || incoming.pathname;
  const publicPath =
    path.startsWith("/") && !path.startsWith("//")
      ? path
      : "/pagina-no-encontrada";
  incoming.searchParams.delete("path");
  const url = new URL(publicPath, origin);
  url.search = incoming.search;
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }
  if (url.pathname === "/sitemap.xml" && (!canonicalOrigin || preview)) {
    res.writeHead(404, {
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
    });
    res.end();
    return;
  }
  let route = readRoute(url.pathname),
    status = 200,
    property = null,
    properties = [],
    config = { leadsEnabled: false, retentionDays: 90 },
    error = "";
  try {
    if (staticCatalog) {
      properties = await staticCatalog();
    } else {
      if (!apiBase) throw new Error("El catálogo no está configurado.");
      const result = await Promise.all([
        getJson(apiBase, "/api/catalog"),
        getJson(apiBase, "/api/site-config"),
      ]);
      properties = result[0];
      config = result[1];
    }
    if (!Array.isArray(properties))
      throw new Error("El catálogo no está disponible.");
    if (url.pathname === "/sitemap.xml") {
      if (!canonicalOrigin || preview) {
        res.writeHead(404, {
          "X-Robots-Tag": "noindex",
          "Cache-Control": "no-store",
        });
        res.end();
        return;
      }
      const routes = [
        "/",
        "/propietarios",
        ...properties.map(propertyPath),
        ...[...new Set(properties.map(locality))]
          .filter(Boolean)
          .map((city) => `/zonas/${slug(city)}`),
      ];
      res.writeHead(200, {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(
        `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((path) => `<url><loc>${escapeHtml(canonicalOrigin + path)}</loc></url>`).join("")}</urlset>`,
      );
      return;
    }
    const legacy = url.searchParams.get("propiedad");
    if (route.type === "property" || legacy) {
      const key = route.type === "property" ? route.key : legacy;
      if (!/^[\w-]{1,64}$/.test(key))
        throw Object.assign(new Error("Esta propiedad no está disponible."), {
          status: 404,
        });
      property = staticCatalog
        ? properties.find((p) => propertyKey(p) === key || p.id === key)
        : await getJson(apiBase, `/api/properties/${encodeURIComponent(key)}`);
      if (!property)
        throw Object.assign(new Error("Esta propiedad no está disponible."), {
          status: 404,
        });
      const expected = propertyPath(property);
      if (legacy || url.pathname !== expected) {
        url.searchParams.delete("propiedad");
        res.writeHead(308, {
          Location: expected + url.search,
          "Cache-Control": "no-store",
        });
        res.end();
        return;
      }
    }
    if (
      route.type === "zone" &&
      !properties.some((p) => slug(locality(p)) === route.slug)
    )
      status = 404;
    if (route.type === "notfound" || route.type === "admin") status = 404;
  } catch (e) {
    status = e.status === 404 ? 404 : 503;
    error = e.message || "El catálogo no está disponible.";
    properties = [];
  }
  const city =
    route.type === "zone"
      ? locality(properties.find((p) => slug(locality(p)) === route.slug) || {})
      : "";
  let title = property
    ? `${property.title} | GMP`
    : route.type === "owners"
      ? "Vendé o alquilá tu propiedad | GMP"
      : city
        ? `Propiedades en ${city} | GMP`
        : route.type === "favorites"
          ? "Tus propiedades favoritas | GMP"
          : route.type === "privacy"
            ? "Privacidad | GMP"
            : brand;
  if (status === 404 && route.type !== "property") {
    route = { type: "notfound" };
    title = "Página no encontrada | GMP";
  }
  const description = property
    ? `${property.operation}: ${property.title}. ${property.location}. Referencia ${propertyKey(property)}. ${property.description || ""}`
        .replace(/\s+/g, " ")
        .slice(0, 165)
    : city
      ? `Consultá las propiedades publicadas por GMP en ${city}. Fichas, fotos y contacto para compra, venta y alquiler.`
      : route.type === "owners"
        ? "Contanos sobre la propiedad que querés vender o alquilar. Atención directa de Gonzalo Martínez Propiedades en La Paz, Canelones y Montevideo."
        : "Compra, venta y alquiler de casas, apartamentos y terrenos. Atención directa de Gonzalo Martínez Propiedades en La Paz, Canelones y Montevideo.";
  const noindex =
    preview ||
    !canonicalOrigin ||
    status !== 200 ||
    ["favorites", "privacy"].includes(route.type) ||
    (!property && url.searchParams.size > 0);
  const canonical = canonicalOrigin
    ? canonicalOrigin + (property ? propertyPath(property) : url.pathname)
    : "";
  const media = property?.image?.startsWith("/api/")
    ? `${apiBase}${property.image}`
    : property?.image
      ? new URL(property.image, origin).href
      : `${origin}/images/rambla-1280.webp`;
  const schema =
    canonicalOrigin && status === 200
      ? property
        ? {
            "@context": "https://schema.org",
            "@type": "RealEstateListing",
            url: canonical,
            name: property.title,
            description,
            offers: {
              "@type": "Offer",
              price: property.price,
              priceCurrency: property.currency,
              url: canonical,
            },
            mainEntity: {
              "@type":
                property.kind === "Apartamento"
                  ? "Apartment"
                  : property.kind === "Casa"
                    ? "House"
                    : "Place",
              name: property.title,
              image: media,
              address: {
                "@type": "PostalAddress",
                addressLocality: locality(property),
                addressCountry: "UY",
              },
            },
          }
        : {
            "@context": "https://schema.org",
            "@type": "RealEstateAgent",
            name: "Gonzalo Martínez Propiedades",
            url: canonicalOrigin,
            telephone: "+59894163486",
            email: "info@gonzalomartinez.com.uy",
            address: {
              "@type": "PostalAddress",
              streetAddress: "Batlle y Ordóñez 396",
              addressLocality: "La Paz",
              addressRegion: "Canelones",
              addressCountry: "UY",
            },
          }
      : null;
  const data = { properties, property, config, error };
  const renderUrl =
    status === 404 && route.type === "notfound"
      ? new URL("/pagina-no-encontrada", origin).href
      : url.href;
  const body = render(renderUrl, data);
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /<meta\s+name="description"[\s\S]*?>/i,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    );
  if (route.type !== "home") {
    html = html.replace(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/gi, "");
  }
  const head = `<meta name="robots" content="${noindex ? "noindex, follow" : "index, follow"}"/><meta property="og:type" content="${property ? "article" : "website"}"/><meta property="og:title" content="${escapeHtml(title)}"/><meta property="og:description" content="${escapeHtml(description)}"/><meta property="og:image" content="${escapeHtml(media)}"/><meta name="twitter:card" content="summary_large_image"/>${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}"/><meta property="og:url" content="${escapeHtml(canonical)}"/>` : ""}${schema ? `<script type="application/ld+json">${json(schema)}</script>` : ""}`;
  html = html
    .replace("</head>", head + "</head>")
    .replace(
      '<div id="root"></div>',
      `<div id="root" data-ssr="true">${body}</div><script id="gmp-bootstrap" type="application/json">${json({ url: renderUrl, data })}</script>`,
    );
  res.writeHead(status, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    ...(noindex ? { "X-Robots-Tag": "noindex, follow" } : {}),
  });
  res.end(req.method === "HEAD" ? undefined : html);
}
