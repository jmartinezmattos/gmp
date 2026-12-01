import React from "react";

export default function AdminLocationEditor({
  form,
  onChange,
  neighborhoods,
  disabled,
}) {
  const flags = {
    showDepartment: form.showDepartment ?? false,
    showCity: form.showCity ?? true,
    showNeighborhood: form.showNeighborhood ?? true,
  };
  const departments = [
    ...new Set(
      [...neighborhoods.map((row) => row.department), form.department].filter(
        Boolean,
      ),
    ),
  ].sort();
  const cities = [
    ...new Set(
      [
        ...neighborhoods
          .filter(
            (row) => !form.department || row.department === form.department,
          )
          .map((row) => row.city),
        form.city,
      ].filter(Boolean),
    ),
  ].sort();
  const selected = neighborhoods.find(
    (row) =>
      row.department === form.department &&
      row.city === form.city &&
      row.name === form.neighborhood,
  );
  function update(changes) {
    const next = { ...form, ...flags, ...changes };
    const parts = [
      next.showCity && next.city,
      next.showNeighborhood && next.neighborhood,
      next.showDepartment && next.department,
    ].filter(Boolean);
    next.location = [...new Set(parts)].join(", ");
    onChange(next);
  }
  return (
    <fieldset className="property-location-editor">
      <legend>Ubicación de la propiedad</legend>
      <p>Seleccioná los datos y elegí cuáles se muestran en la ficha.</p>
      {form.id &&
        form.showCity == null &&
        form.showNeighborhood == null &&
        form.showDepartment == null && (
          <p>
            Se conserva la ubicación original hasta que cambies una selección.
          </p>
        )}
      <div className="location-editor-fields">
        <div>
          <label>
            Departamento
            <select
              value={form.department || ""}
              disabled={disabled}
              onChange={(e) =>
                update({
                  department: e.target.value || null,
                  city: null,
                  neighborhood: null,
                })
              }
            >
              <option value="">Seleccionar departamento</option>
              {departments.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="location-visibility">
            <input
              type="checkbox"
              checked={flags.showDepartment}
              disabled={disabled}
              onChange={(e) => update({ showDepartment: e.target.checked })}
            />{" "}
            Mostrar departamento
          </label>
        </div>
        <div>
          <label>
            Ciudad
            <select
              value={form.city || ""}
              disabled={disabled}
              onChange={(e) => {
                const city = e.target.value;
                const match = neighborhoods.find(
                  (row) =>
                    row.city === city &&
                    (!form.department || row.department === form.department),
                );
                update({
                  department: match?.department || form.department,
                  city: city || null,
                  neighborhood: null,
                });
              }}
            >
              <option value="">Seleccionar ciudad</option>
              {cities.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label className="location-visibility">
            <input
              type="checkbox"
              checked={flags.showCity}
              disabled={disabled}
              onChange={(e) => update({ showCity: e.target.checked })}
            />{" "}
            Mostrar ciudad
          </label>
        </div>
        <div>
          <label>
            Barrio
            <select
              value={selected?.id || (form.neighborhood ? "__legacy__" : "")}
              disabled={disabled}
              onChange={(e) => {
                const row = neighborhoods.find(
                  (item) => item.id === e.target.value,
                );
                update(
                  row
                    ? {
                        department: row.department,
                        city: row.city,
                        neighborhood: row.name,
                      }
                    : { neighborhood: null },
                );
              }}
            >
              <option value="">Seleccionar barrio</option>
              {form.neighborhood && !selected && (
                <option value="__legacy__">{form.neighborhood} (actual)</option>
              )}
              {neighborhoods.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name} — {row.city}, {row.department}
                </option>
              ))}
            </select>
          </label>
          <label className="location-visibility">
            <input
              type="checkbox"
              checked={flags.showNeighborhood}
              disabled={disabled}
              onChange={(e) => update({ showNeighborhood: e.target.checked })}
            />{" "}
            Mostrar barrio
          </label>
        </div>
      </div>
      <p>
        Texto visible:{" "}
        {form.location || "Seleccioná al menos un dato para mostrar."}
      </p>
    </fieldset>
  );
}
