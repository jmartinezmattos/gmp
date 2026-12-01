export const normalize = (text = "") =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const money = (p) =>
  p.price == null
    ? "Consultar precio"
    : `${p.currency === "USD" ? "USD" : "$"} ${Number(p.price).toLocaleString("es-UY")}`;

export const propertyImages = (p) =>
  [...new Set([p.image, ...(p.images || [])])].filter(Boolean);
export const propertyKey = (p) => p.reference || p.id;
export const slug = (text) =>
  normalize(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const propertyPath = (p) =>
  `/propiedades/${encodeURIComponent(propertyKey(p))}/${slug(p.title)}`;
export const locality = (p) => p.city || p.location?.split(",")[0].trim() || "";
export function selectedLocations(value) {
  if (!value || value === "Todos") return [];
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      if (
        Array.isArray(parsed) &&
        parsed.every((item) => typeof item === "string")
      )
        return parsed;
    } catch {
      return [];
    }
    return [];
  }
  return [value];
}

export const whatsapp = (
  message = "Hola, me gustaría consultar por una propiedad.",
) => `https://wa.me/59894163486?text=${encodeURIComponent(message)}`;

export const ownerMessage =
  "Hola, tengo una propiedad para vender o alquilar y quisiera asesoramiento.";

export function propertyMessage(p, origin = "", visit = false) {
  return `Hola, ${visit ? "quisiera solicitar una visita para" : "quisiera consultar por"} ${p.title} en ${p.location}. Referencia: ${propertyKey(p)}. ${origin}${propertyPath(p)}${visit ? " Entiendo que la visita queda pendiente de confirmación." : ""}`;
}

export function imageVariant(path, api = "", width = 480) {
  if (!path?.startsWith("/api/images/"))
    return path || "/images/property-placeholder.svg";
  return `${api}${path}?w=${width}&format=webp`;
}

export function filterProperties(items, filters) {
  const {
    operation,
    kind,
    neighborhood,
    beds,
    baths,
    query,
    currency,
    minPrice,
    maxPrice,
    minArea,
    garage,
    sort,
  } = filters;
  const result = items.filter(
    (p) =>
      p.published &&
      !["Vendida", "Alquilada"].includes(p.availability) &&
      (operation === "Todas" || p.operation === operation) &&
      (kind === "Todos" || kind.split(",").includes(p.kind)) &&
      (neighborhood === "Todos" ||
        selectedLocations(neighborhood).some(
          (location) => locality(p) === location || p.neighborhood === location,
        )) &&
      (beds === "Todos" ||
        (beds === "4+" ? p.bedrooms >= 4 : p.bedrooms === Number(beds))) &&
      (baths === "Todos" ||
        (baths === "3+" ? p.bathrooms >= 3 : p.bathrooms === Number(baths))) &&
      (currency === "Todas" || p.currency === currency) &&
      (!minPrice || (p.price != null && Number(p.price) >= Number(minPrice))) &&
      (!maxPrice || (p.price != null && Number(p.price) <= Number(maxPrice))) &&
      (!minArea || (p.area != null && Number(p.area) >= Number(minArea))) &&
      (garage !== "si" || (p.garage != null && p.garage > 0)) &&
      normalize(
        [p.title, p.location, propertyKey(p), p.neighborhood, p.city]
          .filter(Boolean)
          .join(" "),
      ).includes(normalize(query)),
  );
  if (sort === "destacadas") return result;
  return result.sort(
    (a, b) =>
      (a.price == null) - (b.price == null) ||
      a.currency.localeCompare(b.currency) ||
      (sort === "menor" ? a.price - b.price : b.price - a.price),
  );
}

export function filterError(filters) {
  if ((filters.minPrice || filters.maxPrice) && filters.currency === "Todas")
    return "Elegí una moneda para filtrar por presupuesto.";
  if (
    filters.minPrice &&
    filters.maxPrice &&
    Number(filters.minPrice) > Number(filters.maxPrice)
  )
    return "El precio mínimo no puede superar al máximo.";
  return "";
}

export function readRoute(pathname) {
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return "";
      }
    });
  if (!segments.length) return { type: "home" };
  if (
    segments[0] === "propiedades" &&
    segments.length >= 2 &&
    segments.length <= 3 &&
    /^[\w-]{1,64}$/.test(segments[1])
  )
    return { type: "property", key: segments[1] };
  if (segments[0] === "zonas" && segments.length === 2)
    return { type: "zone", slug: segments[1] };
  if (segments[0] === "admin" && segments.length === 1)
    return { type: "admin" };
  return { type: "notfound" };
}
