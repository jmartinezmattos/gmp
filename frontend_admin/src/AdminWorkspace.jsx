import React, { useEffect, useState } from "react";
import { request } from "../../frontend/src/api.js";

const statuses = [
  "Nueva",
  "Contactada",
  "Calificada",
  "Visita confirmada",
  "Visita realizada",
  "Cerrada",
];
export default function AdminWorkspace({ token, open }) {
  const [tab, setTab] = useState("inquiries"),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [version, setVersion] = useState(0),
    [busy, setBusy] = useState(""),
    [notifications, setNotifications] = useState(null),
    [notificationBusy, setNotificationBusy] = useState(false);
  useEffect(() => {
    if (!open || tab !== "inquiries") return;
    const controller = new AbortController();
    setNotifications(null);
    request("/api/admin/notification-settings", {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((result) => {
        if (!controller.signal.aborted) setNotifications(result);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [open, tab, token]);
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
  async function updateNotifications(enabled) {
    setNotificationBusy(true);
    setError("");
    try {
      const result = await request("/api/admin/notification-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled }),
      });
      setNotifications(result);
    } catch (e) {
      setError(e.message);
    } finally {
      setNotificationBusy(false);
    }
  }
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
  const received = (data?.counters || [])
    .filter((row) => row.event === "lead_received")
    .reduce((total, row) => total + row.count, 0);
  return (
    <section
      id="admin-consultas"
      className="admin-workspace"
      aria-label="Consultas y actividad"
      hidden={!open}
    >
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
          {tab === "inquiries" && notifications && (
            <div>
              <label>
                <input
                  type="checkbox"
                  checked={notifications.enabled}
                  disabled={
                    notificationBusy ||
                    (!notifications.configured && !notifications.enabled)
                  }
                  onChange={(e) => updateNotifications(e.target.checked)}
                />
                Recibir nuevas consultas por correo
              </label>
              {!notifications.configured && (
                <p>El correo todavía no está configurado en el servidor.</p>
              )}
            </div>
          )}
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
              <p>Consultas de los últimos {data?.days || 28} días.</p>
              <div className="metric-grid">
                <div>
                  Consultas recibidas
                  <strong>{received}</strong>
                </div>
              </div>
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
