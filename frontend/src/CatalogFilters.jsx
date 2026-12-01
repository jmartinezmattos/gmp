import React, { useId, useState } from "react";
import { Bath, BedDouble, ChevronDown, MapPin, X } from "lucide-react";
import { defaults } from "./catalog-url.js";
import { filterError } from "./property-utils.js";

function SelectField({ label, icon: Icon, value, onChange, options, active }) {
  return (
    <label className={active ? "filter-active" : ""}>
      <span className="filter-label">
        {Icon && <Icon size={16} aria-hidden="true" />}
        {label}
      </span>
      <span className="filter-select">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          {options.map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    </label>
  );
}

export function PropertyKindField({ value, onChange }) {
  const kinds = [
    ["Casa", "Casas"],
    ["Apartamento", "Apartamentos"],
    ["Terreno", "Terrenos"],
    ["Local", "Locales"],
  ];
  const selected = value === "Todos" ? [] : value.split(",");
  return (
    <details className="kind-picker">
      <summary aria-label="Tipos de propiedad">
        {selected.length
          ? kinds
              .filter(([kind]) => selected.includes(kind))
              .map(([, label]) => label)
              .join(", ")
          : "Tipo de propiedad"}
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <fieldset className="kind-options">
        <legend className="sr-only">Tipos de propiedad</legend>
        {kinds.map(([kind, label]) => (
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

export default function CatalogFilters({
  filters,
  onChange,
  locations,
  onReset,
  resultCount,
}) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const change = (key) => (value) => onChange(key, value);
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
  const activeCount = chips.filter(
    (key) => key !== "query" && key !== "operation",
  ).length;
  const error = filterError(filters);
  const toggleContent = (
    <>
      <span>Filtros</span>
      {activeCount > 0 && (
        <span className="filter-count">
          {activeCount} {activeCount === 1 ? "activo" : "activos"}
        </span>
      )}
      <ChevronDown size={18} aria-hidden="true" />
    </>
  );
  const panel = (
    <div className="catalog-filters-panel">
      <div
        className="advanced-filters"
        role="group"
        aria-label="Filtrar propiedades"
      >
        <SelectField
          label="Ubicación"
          icon={MapPin}
          value={filters.neighborhood}
          onChange={change("neighborhood")}
          active={filters.neighborhood !== "Todos"}
          options={[
            ["Todos", "Todas"],
            ...locations.map((value) => [value, value]),
          ]}
        />
        <SelectField
          label="Dormitorios"
          icon={BedDouble}
          value={filters.beds}
          onChange={change("beds")}
          active={filters.beds !== "Todos"}
          options={["Todos", "0", "1", "2", "3", "4+"].map((value) => [
            value,
            value === "Todos"
              ? "Cualquiera"
              : value === "0"
                ? "Monoambiente"
                : value,
          ])}
        />
        <SelectField
          label="Baños"
          icon={Bath}
          value={filters.baths}
          onChange={change("baths")}
          active={filters.baths !== "Todos"}
          options={["Todos", "0", "1", "2", "3+"].map((value) => [
            value,
            value === "Todos" ? "Cualquiera" : value,
          ])}
        />
      </div>
      <fieldset className="budget-filters">
        <legend>Presupuesto</legend>
        <label>
          Moneda
          <select
            value={filters.currency}
            onChange={(e) => onChange("currency", e.target.value)}
          >
            <option value="Todas">Elegir moneda</option>
            <option value="USD">USD · dólares</option>
            <option value="UYU">UYU · pesos uruguayos</option>
          </select>
        </label>
        <label>
          Precio mínimo
          <input
            type="number"
            min="0"
            max="99999999999"
            step="0.01"
            inputMode="decimal"
            placeholder="Sin mínimo"
            value={filters.minPrice}
            onChange={(e) => onChange("minPrice", e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "budget-error" : undefined}
          />
        </label>
        <label>
          Precio máximo
          <input
            type="number"
            min="0"
            max="99999999999"
            step="0.01"
            inputMode="decimal"
            placeholder="Sin máximo"
            value={filters.maxPrice}
            onChange={(e) => onChange("maxPrice", e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "budget-error" : undefined}
          />
        </label>
      </fieldset>
      <fieldset className="additional-filters">
        <legend>Superficie y garaje</legend>
        <label>
          Superficie mínima (m²)
          <input
            type="number"
            min="0"
            max="10000000"
            inputMode="numeric"
            value={filters.minArea}
            onChange={(e) => onChange("minArea", e.target.value)}
            placeholder="Sin mínimo"
          />
        </label>
        <label>
          Garaje
          <select
            value={filters.garage}
            onChange={(e) => onChange("garage", e.target.value)}
          >
            <option value="Todos">Cualquiera</option>
            <option value="si">Con garaje confirmado</option>
          </select>
        </label>
        <p>
          La superficie corresponde a la indicada en cada ficha. Los datos sin
          confirmar no se consideran cero.
        </p>
      </fieldset>
      {chips.length > 0 && (
        <div className="filter-chips" aria-label="Filtros activos">
          {chips.map((key) => (
            <button
              key={key}
              aria-label={`Quitar filtro de ${labels[key]}`}
              onClick={() => onChange(key, defaults[key])}
            >
              {labels[key]}: {filters[key]}
              <X size={15} />
            </button>
          ))}
          <button onClick={onReset}>Limpiar todos los filtros</button>
        </div>
      )}
    </div>
  );
  return (
    <>
      <div className="catalog-filter-toolbar">
        <p className="result-count" aria-live="polite">
          {resultCount !== null &&
            `${resultCount} ${resultCount === 1 ? "propiedad" : "propiedades"}`}
        </p>
        <div className="catalog-filter-actions">
          <button
            className="secondary catalog-filter-toggle"
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={() => setExpanded((open) => !open)}
          >
            {toggleContent}
          </button>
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
      <div id={panelId} hidden={!expanded}>
        {panel}
      </div>
      {error && (
        <p id="budget-error" className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
