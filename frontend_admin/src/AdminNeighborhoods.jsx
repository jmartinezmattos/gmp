import React, { useState } from "react";
import { request } from "../../frontend/src/api.js";

const blank = { department: "", city: "", name: "" };

export default function AdminNeighborhoods({ token, rows, onRefresh, open }) {
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { id, ...body } = form;
      await request(`/api/admin/neighborhoods${id ? `/${id}` : ""}`, {
        method: id ? "PUT" : "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      setForm(blank);
      await onRefresh();
      setMessage("Barrio guardado.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(row) {
    if (
      busy ||
      !window.confirm(
        `¿Eliminar ${row.name}, ${row.city}? Las propiedades existentes conservarán su ubicación.`,
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      await request(`/api/admin/neighborhoods/${row.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (form.id === row.id) setForm(blank);
      await onRefresh();
      setMessage("Barrio eliminado.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id="admin-barrios"
      className="admin-neighborhoods"
      aria-label="Administrar barrios"
      hidden={!open}
    >
      {open && (
        <>
          <h2>Administrar barrios</h2>
          <p>
            Los cambios en esta lista no modifican las propiedades ya guardadas.
          </p>
          <form className="neighborhood-form" onSubmit={save}>
            {[
              ["department", "Departamento", 80],
              ["city", "Ciudad", 80],
              ["name", "Barrio", 100],
            ].map(([key, label, max]) => (
              <label key={key}>
                {label}
                <input
                  required
                  maxLength={max}
                  value={form[key]}
                  onChange={(event) =>
                    setForm({ ...form, [key]: event.target.value })
                  }
                  disabled={busy}
                />
              </label>
            ))}
            <button className="primary" disabled={busy}>
              {form.id ? "Guardar cambios" : "Agregar barrio"}
            </button>
            {form.id && (
              <button
                className="secondary"
                type="button"
                onClick={() => setForm(blank)}
                disabled={busy}
              >
                Cancelar edición
              </button>
            )}
          </form>
          {message && <p role="status">{message}</p>}
          <div className="neighborhood-list">
            <table className="neighborhood-table">
              <thead>
                <tr>
                  <th scope="col">Departamento</th>
                  <th scope="col">Ciudad</th>
                  <th scope="col">Barrio</th>
                  <th scope="col" className="neighborhood-actions-heading">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.department}</td>
                    <td>{row.city}</td>
                    <td>{row.name}</td>
                    <td className="neighborhood-actions">
                      <button
                        type="button"
                        onClick={() => setForm(row)}
                        disabled={busy}
                        aria-label={`Editar ${row.name}, ${row.city}`}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(row)}
                        disabled={busy}
                        aria-label={`Eliminar ${row.name}, ${row.city}`}
                      >
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
