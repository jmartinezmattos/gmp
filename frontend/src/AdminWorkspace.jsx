import React, { useEffect, useState } from "react";
import { request } from "./api.js";

const statuses = [
  "Nueva",
  "Contactada",
  "Calificada",
  "Visita confirmada",
  "Visita realizada",
  "Cerrada",
];
const names = {
  search_submit: "Búsquedas",
  search_empty: "Búsquedas sin resultados",
  property_view: "Fichas vistas",
  whatsapp_click: "Clics en WhatsApp",
  visit_request: "Intenciones de visita",
  owner_lead_submit: "Formularios de propietarios",
  lead_received: "Consultas recibidas",
};
export default function AdminWorkspace({ token }) {
  const [open, setOpen] = useState(false),
    [tab, setTab] = useState("inquiries"),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [version, setVersion] = useState(0),
    [busy, setBusy] = useState("");
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setData(null);
    request(`/api/admin/${tab}`, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [open, tab, token, version]);
  async function updateInquiry(item, status) {
    if (busy) return;
    setBusy(item.id);
    setError("");
    try {
      await request(`/api/admin/inquiries/${item.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      setVersion((n) => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  async function removeInquiry(item) {
    if (
      !window.confirm(
        `¿Eliminar la consulta de ${item.name}? Se borrarán sus datos de contacto y mensaje.`,
      )
    )
      return;
    setBusy(item.id);
    setError("");
    try {
      await request(`/api/admin/inquiries/${item.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setVersion((n) => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }
  const rows = Array.isArray(data) ? data : [];
  const counters = data?.counters || [];
  const total = (event) =>
    counters
      .filter((row) => row.event === event)
      .reduce((n, row) => n + row.count, 0);
  return (
    <section className="admin-workspace" aria-label="Consultas y actividad">
      <button
        className="secondary"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open
          ? "Cerrar consultas y actividad"
          : "Consultas, métricas y actividad"}
      </button>
      {open && (
        <>
          <h2>Consultas y actividad</h2>
          <div className="workspace-tabs">
            {[
              ["inquiries", "Consultas"],
              ["metrics", "Métricas"],
              ["audit", "Historial"],
            ].map(([value, label]) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                aria-pressed={tab === value}
              >
                {label}
              </button>
            ))}
            <button onClick={() => setVersion((n) => n + 1)}>Actualizar</button>
          </div>
          {loading && <p role="status">Cargando…</p>}
          {error && <p role="alert">{error}</p>}
          {tab === "inquiries" && !loading && (
            <div className="inquiry-list">
              {rows.length === 0 && (
                <p>
                  Todavía no hay consultas vigentes recibidas desde el sitio.
                </p>
              )}
              {rows.map((item) => (
                <article className="inquiry-card" key={item.id}>
                  <h3>{item.name}</h3>
                  <p>
                    {item.intent === "owner"
                      ? "Propietario"
                      : item.intent === "visit"
                        ? "Solicitud de visita"
                        : "Consulta"}
                    {item.reference ? ` · Referencia ${item.reference}` : ""}
                  </p>
                  <a
                    href={
                      item.contact_kind === "email"
                        ? `mailto:${encodeURIComponent(item.contact)}`
                        : `tel:${item.contact.replace(/[^+\d]/g, "")}`
                    }
                  >
                    {item.contact}
                  </a>
                  <p>{item.message}</p>
                  {item.preference && (
                    <p>
                      Preferencia de visita: {item.preference} (hora de Uruguay;
                      pendiente de coordinación).
                    </p>
                  )}
                  <small>
                    Recibida:{" "}
                    {new Date(item.created_at).toLocaleString("es-UY", {
                      timeZone: "America/Montevideo",
                    })}{" "}
                    · Datos hasta{" "}
                    {new Date(item.expires_at).toLocaleDateString("es-UY", {
                      timeZone: "America/Montevideo",
                    })}
                  </small>
                  <div>
                    <label>
                      Estado
                      <select
                        value={item.status}
                        disabled={busy === item.id}
                        onChange={(e) => updateInquiry(item, e.target.value)}
                      >
                        {statuses.map((status) => (
                          <option key={status}>{status}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="danger"
                      onClick={() => removeInquiry(item)}
                      disabled={busy === item.id}
                    >
                      Eliminar consulta
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
          {tab === "metrics" && !loading && (
            <>
              <p>
                Últimos {data?.days || 28} días. Son acciones registradas, no
                usuarios únicos. Las estadísticas de navegación son históricas;
                su recopilación está desactivada. Las consultas recibidas se
                cuentan al guardarse.
              </p>
              <div className="metric-grid">
                {Object.entries(names).map(([event, label]) => (
                  <div key={event}>
                    {label}
                    <strong>{total(event)}</strong>
                  </div>
                ))}
              </div>
              <h3>Experiencia de navegación</h3>
              <p>
                LCP, INP y CLS son mediciones opcionales de los visitantes. Sin
                volumen suficiente no se afirma que Core Web Vitals esté
                aprobado.
              </p>
              {["LCP", "INP", "CLS"].flatMap((metric) =>
                ["mobile", "desktop"].map((device) => {
                  const samples = counters.filter(
                    (row) =>
                      row.event === "web_vital" &&
                      row.dimension.split("/")[2] === metric &&
                      row.dimension.split("/")[1] === device,
                  );
                  const count = samples.reduce((n, row) => n + row.count, 0);
                  const good = samples
                    .filter((row) => row.dimension.endsWith("/good"))
                    .reduce((n, row) => n + row.count, 0);
                  return (
                    <p key={`${metric}-${device}`}>
                      <strong>
                        {metric} ·{" "}
                        {device === "mobile" ? "móvil" : "escritorio"}
                      </strong>
                      :{" "}
                      {count > 0
                        ? `${good} de ${count} muestras dentro del objetivo${count < 100 ? " · volumen insuficiente para una conclusión estable" : ""}`
                        : "sin muestras disponibles"}
                      .
                    </p>
                  );
                }),
              )}
              <h3>Seguimiento de consultas conservadas</h3>
              <div className="metric-grid">
                {Object.entries(data?.outcomes || {}).map(([status, count]) => (
                  <div key={status}>
                    {status}
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
              <p>
                Tiempo promedio hasta el primer estado de atención:{" "}
                {data?.averageResponseMinutes == null
                  ? "sin datos suficientes"
                  : `${data.averageResponseMinutes} minutos`}
                . La medición comienza al marcar la consulta como contactada,
                calificada o con visita; no verifica llamadas externas.
              </p>
              <h3>Actividad por propiedad</h3>
              <ul>
                {[
                  ...new Set(
                    counters.map((row) => row.reference).filter(Boolean),
                  ),
                ].map((reference) => (
                  <li key={reference}>
                    {reference}:{" "}
                    {counters
                      .filter(
                        (row) =>
                          row.reference === reference &&
                          row.event === "property_view",
                      )
                      .reduce((n, row) => n + row.count, 0)}{" "}
                    vistas,{" "}
                    {counters
                      .filter(
                        (row) =>
                          row.reference === reference &&
                          row.event === "whatsapp_click",
                      )
                      .reduce((n, row) => n + row.count, 0)}{" "}
                    clics a WhatsApp,{" "}
                    {counters
                      .filter(
                        (row) =>
                          row.reference === reference &&
                          row.event === "lead_received",
                      )
                      .reduce((n, row) => n + row.count, 0)}{" "}
                    consultas recibidas.
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === "audit" && !loading && (
            <ol className="audit-list">
              {rows.length === 0 && <li>No hay acciones registradas.</li>}
              {rows.map((item) => (
                <li key={item.id}>
                  {new Date(item.created_at).toLocaleString("es-UY", {
                    timeZone: "America/Montevideo",
                  })}{" "}
                  · {item.actor} ·{" "}
                  {{
                    property_created: "Propiedad creada",
                    property_updated: "Propiedad actualizada",
                    property_deleted: "Propiedad eliminada",
                    inquiry_status: "Estado de consulta actualizado",
                    inquiry_deleted: "Consulta eliminada",
                  }[item.action] || item.action}{" "}
                  · {item.reference}
                  {item.fields.length ? ` · ${item.fields.join(", ")}` : ""}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
