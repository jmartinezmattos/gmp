export const API = import.meta.env.VITE_API_URL || "";
export const STATIC_CATALOG = import.meta.env.VITE_CATALOG_SOURCE === "static";

export async function request(path, options = {}) {
  if (
    STATIC_CATALOG &&
    (path === "/api/catalog" ||
      path === "/api/properties" ||
      path.startsWith("/api/properties/"))
  ) {
    const { default: catalog } = await import("./data/properties.json");
    if (path.startsWith("/api/properties/")) {
      const key = decodeURIComponent(path.split("/").at(-1));
      const found = catalog.find((p) => p.id === key || p.reference === key);
      if (!found)
        throw Object.assign(new Error("Esta propiedad no está disponible."), {
          status: 404,
        });
      return structuredClone(found);
    }
    return structuredClone(catalog);
  }
  const response = await fetch(API + path, options);
  if (!response.ok) {
    let error;
    try {
      error = await response.json();
    } catch {
      /* Preserve a useful message for non-JSON outages. */
    }
    throw Object.assign(
      new Error(
        typeof error?.detail === "string"
          ? error.detail
          : `No pudimos completar la solicitud (${response.status}).`,
      ),
      { status: response.status, fields: error?.errors || [] },
    );
  }
  return response.status === 204 ? null : response.json();
}
