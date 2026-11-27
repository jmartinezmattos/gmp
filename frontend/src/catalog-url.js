export const defaults = {
  operation: "Todas",
  kind: "Todos",
  neighborhood: "Todos",
  beds: "Todos",
  baths: "Todos",
  query: "",
  sort: "destacadas",
};
const options = {
  operation: ["Todas", "Venta", "Alquiler"],
  kind: ["Todos", "Apartamento", "Casa", "Terreno", "Local"],
  beds: ["Todos", "0", "1", "2", "3", "4+"],
  baths: ["Todos", "0", "1", "2", "3+"],
  sort: ["destacadas", "menor", "mayor"],
};
export function readCatalogUrl(search = location.search) {
  const params = new URLSearchParams(search);
  const filters = { ...defaults };
  for (const key of Object.keys(filters)) {
    const value = params.get(key);
    if (options[key]?.includes(value)) filters[key] = value;
    else if (["neighborhood", "query"].includes(key) && value)
      filters[key] = value.trim().slice(0, 160);
  }
  const property = params.get("propiedad") || "";
  return {
    ...filters,
    property: /^[\w-]{1,64}$/.test(property) ? property : "",
  };
}
export function catalogUrl(filters, property = "") {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(defaults)) {
    if (filters[key] != null && filters[key] !== value)
      params.set(key, filters[key]);
  }
  if (property) params.set("propiedad", property);
  return "/" + (params.size ? `?${params}` : "");
}
