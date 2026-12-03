import React from "react";
import { ChevronDown, X } from "lucide-react";
import { defaults } from "./catalog-url.js";
import { selectedLocations } from "./property-utils.js";

export function PropertyKindField({ value, onChange, availableKinds }) {
  const kinds = [
    ["Casa", "Casas"],
    ["Apartamento", "Apartamentos"],
    ["Terreno", "Terrenos"],
    ["Local", "Locales"],
  ];
  const selected = value === "Todos" ? [] : value.split(",");
  return (
    <details className="kind-picker" name="catalog-search-picker">
      <summary>
        <span className="kind-picker-label">
          {selected.length
            ? kinds
                .filter(([kind]) => selected.includes(kind))
                .map(([, label]) => label)
                .join(", ")
            : "Tipo de propiedad"}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <fieldset className="kind-options">
        <legend className="sr-only">Tipos de propiedad</legend>
        {kinds
          .filter(([kind]) => availableKinds.includes(kind))
          .map(([kind, label]) => (
            <label key={kind}>
              <input
                type="checkbox"
                checked={selected.includes(kind)}
                onChange={(event) => {
                  const next = event.target.checked
                    ? [...selected, kind]
                    : selected.filter((item) => item !== kind);
                  onChange(
                    next.length
                      ? kinds
                          .map(([item]) => item)
                          .filter((item) => next.includes(item))
                          .join(",")
                      : "Todos",
                  );
                }}
              />
              {label}
            </label>
          ))}
      </fieldset>
    </details>
  );
}

export function LocationField({ value, onChange, locations }) {
  const selected = selectedLocations(value);
  return (
    <details className="kind-picker" name="catalog-search-picker">
      <summary aria-label="Ubicaciones">
        <span className="kind-picker-label">
          {selected.length ? selected.join(", ") : "Ubicación"}
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <fieldset className="kind-options">
        <legend className="sr-only">Ubicaciones</legend>
        {locations.map((location) => (
          <label key={location}>
            <input
              type="checkbox"
              checked={selected.includes(location)}
              onChange={(event) => {
                const next = event.target.checked
                  ? [...selected, location]
                  : selected.filter((item) => item !== location);
                onChange(
                  next.length === 0
                    ? "Todos"
                    : next.length === 1
                      ? next[0]
                      : JSON.stringify(next),
                );
              }}
            />
            {location}
          </label>
        ))}
      </fieldset>
    </details>
  );
}

export default function CatalogFilters({
  filters,
  onChange,
  onReset,
  resultCount,
  heading,
}) {
  const labels = {
    operation: "operación",
    kind: "tipo",
    neighborhood: "ubicación",
    beds: "dormitorios",
    baths: "baños",
    query: "búsqueda",
    currency: "moneda",
    minPrice: "precio mínimo",
    maxPrice: "precio máximo",
    minArea: "superficie mínima",
    garage: "garaje",
  };
  const chips = Object.keys(labels).filter(
    (key) => filters[key] !== defaults[key],
  );
  return (
    <>
      <div className="catalog-filter-toolbar">
        <div className="catalog-title-count">
          {heading && (
            <h2 className="home-heading" id="catalog-title">
              {heading}
            </h2>
          )}
          <p className="result-count" aria-live="polite">
            {resultCount !== null &&
              `${resultCount} ${resultCount === 1 ? "propiedad" : "propiedades"}`}
          </p>
        </div>
        <div className="catalog-filter-actions">
          <span className="catalog-sort-wrap">
            <select
              className="catalog-sort"
              aria-label="Ordenar"
              value={filters.sort}
              onChange={(e) => onChange("sort", e.target.value)}
            >
              <option value="destacadas">Ordenar</option>
              <option value="menor">Menor precio</option>
              <option value="mayor">Mayor precio</option>
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </div>
      </div>
      {chips.length > 0 && (
        <div className="filter-chips" aria-label="Filtros activos">
          {chips.map((key) => (
            <button
              key={key}
              aria-label={`Quitar filtro de ${labels[key]}: ${key === "neighborhood" ? selectedLocations(filters[key]).join(", ") : filters[key]}`}
              onClick={() => onChange(key, defaults[key])}
            >
              {labels[key]}:{" "}
              {key === "neighborhood"
                ? selectedLocations(filters[key]).join(", ")
                : filters[key]}
              <X size={15} aria-hidden="true" />
            </button>
          ))}
          <button onClick={onReset}>Limpiar todos los filtros</button>
        </div>
      )}
    </>
  );
}
