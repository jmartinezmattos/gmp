export const defaults = {
  operation: "Todas",
  kind: "Todos",
  neighborhood: "Todos",
  beds: "Todos",
  baths: "Todos",
  query: "",
  sort: "destacadas",
  currency: "Todas",
  minPrice: "",
  maxPrice: "",
  minArea: "",
  garage: "Todos",
};
const options = {
  operation: ["Todas", "Venta", "Alquiler"],
  kind: ["Todos", "Apartamento", "Casa", "Terreno", "Local"],
  beds: ["Todos", "0", "1", "2", "3", "4+"],
  baths: ["Todos", "0", "1", "2", "3+"],
  sort: ["destacadas", "menor", "mayor"],
  currency: ["Todas", "USD", "UYU"],
  garage: ["Todos", "si"],
};
export function readCatalogUrl(search = location.search) {
  const params = new URLSearchParams(search);
  const filters = { ...defaults };
  for (const key of ["operation", "kind", "neighborhood", "query", "sort"]) {
    const value = params.get(key);
    if (key === "kind" && value && value !== "Todos") {
      const selected = [...new Set(value.split(","))];
      if (
        selected.every(
          (kind) => options.kind.includes(kind) && kind !== "Todos",
        )
      )
        filters.kind = selected.join(",");
    } else if (options[key]?.includes(value)) filters[key] = value;
    else if (key === "neighborhood" && value)
      filters[key] = value.trim().slice(0, 1600);
    else if (key === "query" && value)
      filters[key] = value.trim().slice(0, 160);
    else if (
      ["minPrice", "maxPrice", "minArea"].includes(key) &&
      /^\d{1,11}(\.\d{1,2})?$/.test(value || "") &&
      Number(value) >= 0
    )
      filters[key] = value;
  }
  const property = params.get("propiedad") || "";
  return {
    ...filters,
    property: /^[\w-]{1,64}$/.test(property) ? property : "",
  };
}
export function catalogUrl(filters, property = "") {
  const params = new URLSearchParams();
  for (const key of ["operation", "kind", "neighborhood", "query", "sort"]) {
    const value = defaults[key];
    if (filters[key] != null && filters[key] !== value)
      params.set(key, filters[key]);
  }
  if (property) params.set("propiedad", property);
  return "/" + (params.size ? `?${params}` : "");
}
