import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  X,
  Plus,
  Pencil,
  Trash2,
  Save,
} from "lucide-react";
import "../../frontend/src/style.css";
import "../../frontend/src/fonts.css";
import "../../frontend/src/commerce.css";
import "../../frontend/src/theme.css";
import AdminWorkspace from "./AdminWorkspace.jsx";
import AdminNeighborhoods from "./AdminNeighborhoods.jsx";
import AdminLocationEditor from "./AdminLocationEditor.jsx";
import PropertyDetail from "../../frontend/src/PropertyDetail.jsx";
import PreviewDialog from "../../frontend/src/Modal.jsx";
import PropertyImage from "../../frontend/src/PropertyImage.jsx";
import { BrandMark } from "../../frontend/src/SiteLayout.jsx";
import ThemeToggle from "../../frontend/src/ThemeToggle.jsx";
import { API, request } from "../../frontend/src/api.js";
import { money, propertyImages } from "../../frontend/src/property-utils.js";

const publicSite = import.meta.env.VITE_PUBLIC_SITE_URL || "https://www.gmp.uy";

const empty = {
  title: "",
  location: "",
  operation: "Venta",
  kind: "Apartamento",
  price: "",
  currency: "USD",
  bedrooms: 1,
  bathrooms: 1,
  area: "",
  description: "",
  image: "",
  images: [],
  published: false,
};
function LoadState({ loading, loadingMessage, error, onRetry }) {
  return (
    <>
      {loading && (
        <p className="state" role="status">
          {loadingMessage}
        </p>
      )}
      {error && (
        <div className="state" role="alert">
          <p>{error}</p>
          {onRetry && <button onClick={onRetry}>Reintentar</button>}
        </div>
      )}
    </>
  );
}
function Modal({
  children,
  onClose,
  label,
  busy = false,
  className,
  initialFocusRef,
  fallbackFocusRef,
}) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    const fallback = fallbackFocusRef?.current;
    ref.current.showModal();
    initialFocusRef?.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
      else fallback?.focus();
    };
  }, [initialFocusRef, fallbackFocusRef]);
  return (
    <dialog
      ref={ref}
      className={className}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-label={label}
    >
      <button
        className="close"
        onClick={onClose}
        aria-label="Cerrar"
        disabled={busy}
      >
        <X />
      </button>
      {children}
    </dialog>
  );
}

export default function AdminApp() {
  const [items, setItems] = useState([]),
    [savedOrder, setSavedOrder] = useState([]),
    [ordering, setOrdering] = useState(false),
    [dropTarget, setDropTarget] = useState(null),
    [orderNotice, setOrderNotice] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [token, setToken] = useState(""),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [sessionExpires, setSessionExpires] = useState(0),
    [logged, setLogged] = useState(false),
    [form, setForm] = useState(null),
    [saving, setSaving] = useState(false),
    [uploading, setUploading] = useState(false),
    [deleteTarget, setDeleteTarget] = useState(null),
    [deleting, setDeleting] = useState(false),
    [deleteError, setDeleteError] = useState(""),
    [discardChanges, setDiscardChanges] = useState(false),
    [notice, setNotice] = useState(""),
    [preview, setPreview] = useState(null),
    [neighborhoods, setNeighborhoods] = useState([]),
    [neighborhoodError, setNeighborhoodError] = useState(""),
    [adminView, setAdminView] = useState("properties");
  const loadNeighborhoods = useCallback(async () => {
    try {
      const result = await request("/api/admin/neighborhoods", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNeighborhoods(result);
      setNeighborhoodError("");
    } catch (error) {
      setNeighborhoodError(error.message);
    }
  }, [token]);
  useEffect(() => {
    if (logged && token) loadNeighborhoods();
  }, [logged, token, loadNeighborhoods]);
  const newPropertyRef = useRef();
  const cancelDeleteRef = useRef();
  const cancelDiscardRef = useRef();
  const initialForm = useRef("");
  const editorVersion = useRef(0);
  const authVersion = useRef(0);
  const activeLoad = useRef(null);
  const savedOrderRef = useRef([]);
  const draggedProperty = useRef(null);
  const scrollFrame = useRef(null);
  const dragPoint = useRef(null);
  const dirty = form && JSON.stringify(form) !== initialForm.current;
  const orderDirty =
    JSON.stringify(items.map((item) => item.id)) !== JSON.stringify(savedOrder);
  const load = useCallback(async (credential) => {
    activeLoad.current?.abort();
    const controller = new AbortController();
    activeLoad.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await request("/api/admin/properties", {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${credential}` },
      });
      if (controller.signal.aborted) return;
      const previousOrder = savedOrderRef.current;
      const freshOrder = result.map((item) => item.id);
      setItems((current) => {
        if (
          JSON.stringify(current.map((item) => item.id)) ===
          JSON.stringify(previousOrder)
        )
          return result;
        const byId = new Map(result.map((item) => [item.id, item]));
        const kept = current.map((item) => byId.get(item.id)).filter(Boolean);
        const keptIds = new Set(kept.map((item) => item.id));
        return [...kept, ...result.filter((item) => !keptIds.has(item.id))];
      });
      savedOrderRef.current = freshOrder;
      setSavedOrder(freshOrder);
      setLogged(true);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => () => activeLoad.current?.abort(), []);
  useEffect(() => {
    const onDragOver = (event) => {
      if (draggedProperty.current)
        updateDragScroll(event.clientX, event.clientY);
    };
    window.addEventListener("dragover", onDragOver);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      stopDragScroll();
    };
  }, []);
  const endSession = useCallback(() => {
    stopDragScroll();
    draggedProperty.current = null;
    setDropTarget(null);
    authVersion.current += 1;
    editorVersion.current += 1;
    activeLoad.current?.abort();
    setItems([]);
    savedOrderRef.current = [];
    setSavedOrder([]);
    setOrdering(false);
    setOrderNotice("");
    setNeighborhoods([]);
    setNeighborhoodError("");
    setAdminView("properties");
    setLoading(false);
    setError("");
    setNotice("");
    setLogged(false);
    setToken("");
    setPassword("");
    setSessionExpires(0);
    setForm(null);
    setPreview(null);
    setDeleteTarget(null);
    setDiscardChanges(false);
    setUploading(false);
    setSaving(false);
    setDeleting(false);
  }, []);
  useEffect(() => {
    if (!sessionExpires) return;
    const timer = setTimeout(
      endSession,
      Math.max(0, sessionExpires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [sessionExpires, endSession]);
  async function loginAdmin(e) {
    e.preventDefault();
    const version = ++authVersion.current;
    setLoading(true);
    setError("");
    try {
      const session = await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (authVersion.current !== version) return;
      setToken(session.access_token);
      setPassword("");
      setSessionExpires(Date.now() + session.expires_in * 1000);
      await load(session.access_token);
    } catch (e) {
      if (authVersion.current !== version) return;
      setError(e.message);
      setPassword("");
    } finally {
      if (authVersion.current === version) setLoading(false);
    }
  }
  useEffect(() => {
    if (!dirty && !orderDirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty, orderDirty]);
  function openEditor(property) {
    editorVersion.current += 1;
    initialForm.current = JSON.stringify(property);
    setNotice("");
    setForm({ ...property });
  }
  function closeEditor() {
    if (dirty) {
      setDiscardChanges(true);
      return;
    }
    editorVersion.current += 1;
    setForm(null);
  }
  async function save(e) {
    e.preventDefault();
    if (saving || uploading) return;
    if (!form.location || form.location.trim().length < 3) {
      setNotice("Seleccioná al menos una ubicación visible.");
      return;
    }
    const version = editorVersion.current;
    setSaving(true);
    setNotice("");
    try {
      const { id, ...body } = form;
      await request("/api/admin/properties" + (id ? `/${id}` : ""), {
        method: id ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (version !== editorVersion.current) return;
      setForm(null);
      setNotice("Propiedad guardada correctamente.");
      await load(token);
    } catch (e) {
      if (version === editorVersion.current) setNotice(e.message);
    } finally {
      if (version === editorVersion.current) setSaving(false);
    }
  }
  async function upload(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length || saving || uploading) return;
    if (propertyImages(form).length + files.length > 100) {
      setNotice("Podés agregar hasta 100 fotos por propiedad.");
      return;
    }
    const invalid = files.find(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 4 * 1024 * 1024,
    );
    if (invalid) {
      setNotice(
        `Revisá «${invalid.name}»: usá JPEG, PNG o WebP de hasta 4 MB por foto.`,
      );
      return;
    }
    setUploading(true);
    const version = editorVersion.current;
    const uploaded = [];
    const failed = [];
    for (const [index, file] of files.entries()) {
      if (version !== editorVersion.current) return;
      setNotice(`Subiendo foto ${index + 1} de ${files.length}…`);
      try {
        const data = new FormData();
        data.append("file", file);
        const result = await request("/api/admin/images", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: data,
        });
        uploaded.push(result.url);
      } catch (error) {
        failed.push(`«${file.name}»: ${error.message}`);
      }
    }
    if (version !== editorVersion.current) return;
    setForm((current) => {
      if (!current) return current;
      const images = [...new Set([...propertyImages(current), ...uploaded])];
      return { ...current, image: images[0] || "", images };
    });
    setNotice(
      `${uploaded.length} de ${files.length} fotos subidas. ${uploaded.length ? "Guardá la propiedad para aplicar los cambios." : ""}${failed.length ? ` No se pudieron subir: ${failed.join("; ")}` : ""}`,
    );
    setUploading(false);
  }
  function removeImage(url) {
    setForm((current) => {
      const images = propertyImages(current).filter((image) => image !== url);
      return { ...current, image: images[0] || "", images };
    });
    setNotice(
      "Foto quitada de la galería. Guardá la propiedad para aplicar el cambio.",
    );
  }
  function moveImage(url, direction) {
    setForm((current) => {
      const images = propertyImages(current);
      const index = images.indexOf(url),
        target = index + direction;
      if (target < 0 || target >= images.length) return current;
      [images[index], images[target]] = [images[target], images[index]];
      return { ...current, image: images[0], images };
    });
    setNotice(
      "Orden actualizado. Guardá la propiedad para aplicar los cambios.",
    );
  }
  function moveProperty(index, target) {
    if (ordering || index === target || target < 0 || target >= items.length)
      return;
    const next = [...items];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setItems(next);
    setOrderNotice("");
  }
  async function savePropertyOrder() {
    if (ordering || !orderDirty) return;
    const ids = items.map((item) => item.id);
    const version = authVersion.current;
    setOrdering(true);
    setOrderNotice("Guardando el orden…");
    try {
      await request("/api/admin/property-order", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ids }),
      });
      if (version !== authVersion.current) return;
      savedOrderRef.current = ids;
      setSavedOrder(ids);
      setOrderNotice("Orden guardado en el catálogo.");
    } catch (error) {
      if (version === authVersion.current) setOrderNotice(error.message);
    } finally {
      if (version === authVersion.current) setOrdering(false);
    }
  }
  function stopDragScroll() {
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    scrollFrame.current = null;
    dragPoint.current = null;
  }
  function updateDragScroll(x, y) {
    dragPoint.current = { x, y };
    if (scrollFrame.current !== null) return;
    function scroll() {
      scrollFrame.current = null;
      if (!draggedProperty.current || !dragPoint.current) return;
      const point = dragPoint.current;
      const edge = Math.min(100, window.innerHeight / 4);
      const distance =
        point.y < edge
          ? point.y - edge
          : point.y > window.innerHeight - edge
            ? point.y - (window.innerHeight - edge)
            : 0;
      if (!distance) return;
      const speed =
        Math.sign(distance) * Math.min(20, Math.max(2, Math.abs(distance) / 4));
      window.scrollBy(0, speed);
      const target = document
        .elementFromPoint(point.x, point.y)
        ?.closest("[data-property-id]");
      setDropTarget(target?.dataset.propertyId || null);
      scrollFrame.current = requestAnimationFrame(scroll);
    }
    scrollFrame.current = requestAnimationFrame(scroll);
  }
  function finishDrag(targetId) {
    stopDragScroll();
    const sourceId = draggedProperty.current;
    draggedProperty.current = null;
    setDropTarget(null);
    if (!sourceId || !targetId) return;
    const from = items.findIndex((item) => item.id === sourceId);
    const to = items.findIndex((item) => item.id === targetId);
    if (from >= 0 && to >= 0) moveProperty(from, to);
  }
  function touchTarget(event) {
    const touch = event.changedTouches[0];
    return document
      .elementFromPoint(touch.clientX, touch.clientY)
      ?.closest("[data-property-id]")?.dataset.propertyId;
  }
  async function removeProperty() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await request(`/api/admin/properties/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems((current) =>
        current.filter((item) => item.id !== deleteTarget.id),
      );
      savedOrderRef.current = savedOrderRef.current.filter(
        (id) => id !== deleteTarget.id,
      );
      setSavedOrder(savedOrderRef.current);
      setDeleteTarget(null);
      setNotice("Propiedad eliminada correctamente.");
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  }
  return (
    <div className="admin-layout">
      <a className="skip-link" href="#admin-content">
        Saltar al contenido
      </a>
      <header className="admin-header" id="admin-inicio" tabIndex={-1}>
        <div className="page-frame admin-header-inner">
          <div className="brand">
            <BrandMark />
          </div>
          <div className="admin-header-actions">
            <a className="secondary" href={publicSite}>
              Volver al sitio
            </a>
            {logged && (
              <>
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={adminView === "properties"}
                  onClick={() => setAdminView("properties")}
                >
                  Administrar propiedades
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={adminView === "neighborhoods"}
                  onClick={() => setAdminView("neighborhoods")}
                >
                  Administrar barrios
                </button>
                <button
                  type="button"
                  className="secondary"
                  aria-pressed={adminView === "workspace"}
                  onClick={() => setAdminView("workspace")}
                >
                  Consultas
                </button>
              </>
            )}
            {logged && (
              <button className="secondary" type="button" onClick={endSession}>
                Cerrar sesión
              </button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        className={logged ? "page-frame admin" : "page-frame admin admin-login"}
        id="admin-content"
        tabIndex={-1}
      >
        {(!logged || adminView === "properties") && (
          <div className="section-head">
            <h1>Administrar propiedades</h1>
            {logged && (
              <button
                ref={newPropertyRef}
                className="primary"
                disabled={ordering}
                onClick={() => {
                  openEditor(empty);
                }}
              >
                <Plus size={18} /> Nueva propiedad
              </button>
            )}
          </div>
        )}
        {!logged && (
          <form className="login" onSubmit={loginAdmin}>
            <label>
              Usuario
              <input
                type="text"
                required
                minLength={3}
                maxLength={64}
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <label>
              Contraseña
              <input
                type="password"
                required
                maxLength={256}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="primary" disabled={loading}>
              Ingresar <ArrowRight size={16} />
            </button>
            <small>Acceso exclusivo para administradores.</small>
          </form>
        )}
        <LoadState
          loading={loading}
          loadingMessage={logged ? "Cargando propiedades…" : "Ingresando…"}
          error={error}
          onRetry={token ? () => load(token) : undefined}
        />
        {notice && !form && <p role="status">{notice}</p>}
        {logged && (
          <AdminWorkspace token={token} open={adminView === "workspace"} />
        )}
        {logged && (
          <AdminNeighborhoods
            token={token}
            rows={neighborhoods}
            open={adminView === "neighborhoods"}
            onRefresh={loadNeighborhoods}
          />
        )}
        {logged && neighborhoodError && (
          <p role="alert">
            No se pudieron cargar los barrios: {neighborhoodError}{" "}
            <button type="button" onClick={loadNeighborhoods}>
              Reintentar
            </button>
          </p>
        )}
        {logged && adminView === "properties" && (
          <div className="admin-list">
            <p>
              Arrastrá las publicaciones o usá las flechas para ordenarlas en el
              catálogo. Guardá el nuevo orden para publicarlo.
            </p>
            {orderDirty && (
              <button
                type="button"
                className="save-property-order"
                disabled={ordering}
                onClick={savePropertyOrder}
              >
                <Save size={18} aria-hidden="true" />{" "}
                {ordering ? "Guardando…" : "Guardar nuevo orden"}
              </button>
            )}
            <p role="status" aria-live="polite">
              {orderNotice}
            </p>
            {items.map((p, index) => (
              <article
                key={p.id}
                data-property-id={p.id}
                className={
                  dropTarget === p.id
                    ? `property-drop-target ${items.findIndex((item) => item.id === draggedProperty.current) < index ? "drop-after" : "drop-before"}`
                    : undefined
                }
                onDragOver={(event) => {
                  if (!draggedProperty.current || ordering) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDropTarget(p.id);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  finishDrag(p.id);
                }}
              >
                <span
                  className="property-position"
                  aria-label={`Posición ${index + 1}`}
                >
                  {index + 1}
                </span>
                <button
                  type="button"
                  className="property-drag-handle"
                  aria-label={`Arrastrar ${p.title} para ordenar`}
                  title="Arrastrar para ordenar"
                  disabled={ordering}
                  draggable={!ordering}
                  onDragStart={(event) => {
                    draggedProperty.current = p.id;
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", p.id);
                  }}
                  onDragEnd={() => {
                    stopDragScroll();
                    draggedProperty.current = null;
                    setDropTarget(null);
                  }}
                  onTouchStart={() => {
                    draggedProperty.current = p.id;
                  }}
                  onTouchMove={(event) => {
                    const touch = event.changedTouches[0];
                    updateDragScroll(touch.clientX, touch.clientY);
                    setDropTarget(touchTarget(event) || null);
                  }}
                  onTouchEnd={(event) => finishDrag(touchTarget(event))}
                  onTouchCancel={() => {
                    stopDragScroll();
                    draggedProperty.current = null;
                    setDropTarget(null);
                  }}
                >
                  <span aria-hidden="true">⠿</span>
                </button>
                <PropertyImage
                  token={token}
                  src={p.image?.startsWith("/api/") ? API + p.image : p.image}
                  alt=""
                />
                <div className="admin-property-info">
                  <h3>{p.title}</h3>
                  <p>
                    {p.location} · {money(p)}
                  </p>
                  <small>
                    {p.published ? "Publicada" : "Borrador"} ·{" "}
                    {p.availability || "A confirmar"}
                  </small>
                </div>
                <div className="admin-actions">
                  <button
                    type="button"
                    disabled={ordering || index === 0}
                    onClick={() => moveProperty(index, index - 1)}
                    aria-label={`Subir ${p.title} en el catálogo`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={ordering || index === items.length - 1}
                    onClick={() => moveProperty(index, index + 1)}
                    aria-label={`Bajar ${p.title} en el catálogo`}
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => setPreview(p)}
                    aria-label={`Vista previa de ${p.title}`}
                  >
                    Vista previa
                  </button>
                  <button
                    disabled={ordering}
                    onClick={() => {
                      openEditor(p);
                    }}
                    aria-label={`Editar ${p.title}`}
                  >
                    <Pencil size={18} /> Editar
                  </button>
                  <button
                    className="danger"
                    disabled={ordering}
                    onClick={() => {
                      setNotice("");
                      setDeleteError("");
                      setDeleteTarget(p);
                    }}
                    aria-label={`Eliminar ${p.title}`}
                  >
                    <Trash2 size={18} /> Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <footer className="admin-footer">
        <div className="page-frame admin-footer-inner">
          <span>Administración GMP</span>
          {logged && (
            <a className="text-link" href="#admin-inicio">
              Volver arriba <ArrowUp size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </footer>
      {preview && (
        <PreviewDialog
          label="Vista previa privada"
          onClose={() => setPreview(null)}
        >
          <PropertyDetail
            property={preview}
            origin={new URL(publicSite).origin}
            token={token}
            preview
          />
        </PreviewDialog>
      )}
      {form && (
        <Modal
          label={form.id ? "Editar propiedad" : "Nueva propiedad"}
          onClose={closeEditor}
          busy={saving || uploading}
        >
          <form className="property-form" onSubmit={save}>
            <p className="eyebrow">ADMINISTRACIÓN</p>
            <h2>{form.id ? "Editar propiedad" : "Nueva propiedad"}</h2>
            <AdminLocationEditor
              form={form}
              onChange={setForm}
              neighborhoods={neighborhoods}
              disabled={saving}
            />
            {[
              ["title", "Título", "text"],
              ["price", "Precio", "number"],
              ["area", "Superficie (m²)", "number"],
              ["bedrooms", "Dormitorios", "number"],
              ["bathrooms", "Baños", "number"],
            ].map(([key, label, type]) => (
              <label key={key}>
                {label}
                <input
                  required={key !== "bathrooms"}
                  type={type}
                  min={["bedrooms", "bathrooms"].includes(key) ? 0 : 1}
                  maxLength={160}
                  step={key === "price" ? "0.01" : "1"}
                  value={form[key] ?? ""}
                  disabled={saving}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      [key]:
                        key === "bathrooms" && e.target.value === ""
                          ? null
                          : e.target.value,
                    })
                  }
                />
              </label>
            ))}
            {[
              ["operation", "Operación", ["Venta", "Alquiler"]],
              ["kind", "Tipo", ["Apartamento", "Casa", "Terreno", "Local"]],
              ["currency", "Moneda", ["USD", "UYU"]],
            ].map(([key, label, options]) => (
              <label key={key}>
                {label}
                <select
                  value={form[key]}
                  disabled={saving}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                >
                  {options.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <details className="editor-additional">
              <summary>Datos comerciales, ubicación y multimedia</summary>
              <p>
                Completá únicamente datos confirmados. Una ubicación aproximada
                se redondea antes de publicarse. Vendidas y alquiladas salen del
                catálogo público.
              </p>
              <div className="editor-extra-fields">
                {[
                  ["reference", "Referencia comercial", "text"],
                  [
                    "garage",
                    "Cantidad de garajes (vacío si no está confirmado)",
                    "number",
                  ],
                  [
                    "commonExpenses",
                    "Gastos comunes (vacío si no están confirmados)",
                    "number",
                  ],
                  ["verifiedAt", "Fecha de verificación de datos", "date"],
                  ["latitude", "Latitud", "number"],
                  ["longitude", "Longitud", "number"],
                  ["videoUrl", "Vídeo (YouTube o Vimeo HTTPS)", "url"],
                  ["tourUrl", "Recorrido virtual (Matterport HTTPS)", "url"],
                  ["planUrl", "Plano (enlace HTTPS)", "url"],
                ].map(([key, label, type]) => (
                  <label key={key}>
                    {label}
                    <input
                      type={type}
                      value={form[key] ?? ""}
                      maxLength={type === "url" ? 2048 : 100}
                      step={
                        key === "latitude" || key === "longitude"
                          ? "0.000001"
                          : "0.01"
                      }
                      disabled={saving}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          [key]:
                            event.target.value === ""
                              ? null
                              : event.target.value,
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  Moneda de gastos comunes
                  <select
                    value={form.expensesCurrency || "UYU"}
                    onChange={(event) =>
                      setForm({ ...form, expensesCurrency: event.target.value })
                    }
                  >
                    <option>UYU</option>
                    <option>USD</option>
                  </select>
                </label>
                <label>
                  Disponibilidad comercial
                  <select
                    value={form.availability || "A confirmar"}
                    onChange={(event) =>
                      setForm({ ...form, availability: event.target.value })
                    }
                  >
                    {[
                      "A confirmar",
                      "Disponible",
                      "Reservada",
                      "Vendida",
                      "Alquilada",
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Precisión de ubicación
                  <select
                    value={form.locationPrecision || "approximate"}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        locationPrecision: event.target.value,
                      })
                    }
                  >
                    <option value="approximate">Aproximada (zona)</option>
                    <option value="exact">
                      Exacta, autorizada para publicar
                    </option>
                  </select>
                </label>
              </div>
            </details>
            <label className="wide">
              Descripción
              <textarea
                required
                minLength={10}
                maxLength={10000}
                rows={4}
                value={form.description}
                disabled={saving}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </label>
            <label className="wide">
              URL HTTPS de la foto o ruta de foto subida
              <input
                required
                value={form.image}
                disabled={saving || uploading}
                onChange={(e) => {
                  const image = e.target.value;
                  setForm({
                    ...form,
                    image,
                    images: [
                      image,
                      ...(form.images || []).filter(
                        (url) => url !== form.image && url !== image,
                      ),
                    ].filter(Boolean),
                  });
                }}
              />
            </label>
            <label className="wide">
              Subir fotos (JPEG/PNG/WebP, máximo 4 MB por foto)
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                onChange={upload}
                disabled={saving || uploading}
              />
            </label>
            <section
              className="editor-gallery wide"
              aria-label="Fotos de la propiedad"
            >
              <h3>Fotos de la propiedad ({propertyImages(form).length}/100)</h3>
              <p>
                Podés seleccionar varias fotos juntas. Los cambios se aplican al
                guardar.
              </p>
              {propertyImages(form).length ? (
                <ul>
                  {propertyImages(form).map((url, index) => (
                    <li key={url}>
                      <PropertyImage
                        token={token}
                        src={url.startsWith("/api/") ? API + url : url}
                        alt={`Foto ${index + 1} de la propiedad`}
                      />
                      {index === 0 ? (
                        <span className="cover-label">Portada</span>
                      ) : (
                        <button
                          type="button"
                          disabled={saving || uploading}
                          aria-label={`Usar como portada la foto ${index + 1}`}
                          onClick={() =>
                            setForm({
                              ...form,
                              image: url,
                              images: [
                                url,
                                ...propertyImages(form).filter(
                                  (image) => image !== url,
                                ),
                              ],
                            })
                          }
                        >
                          Usar como portada
                        </button>
                      )}
                      <div className="image-order">
                        <button
                          type="button"
                          aria-label={`Mover foto ${index + 1} antes`}
                          disabled={saving || uploading || index === 0}
                          onClick={() => moveImage(url, -1)}
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          aria-label={`Mover foto ${index + 1} después`}
                          disabled={
                            saving ||
                            uploading ||
                            index === propertyImages(form).length - 1
                          }
                          onClick={() => moveImage(url, 1)}
                        >
                          →
                        </button>
                      </div>
                      <button
                        type="button"
                        className="danger"
                        disabled={saving || uploading}
                        aria-label={`Quitar foto ${index + 1}`}
                        onClick={() => removeImage(url)}
                      >
                        <Trash2 size={16} /> Quitar foto
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Agregá al menos una foto antes de guardar.</p>
              )}
            </section>
            <label className="check wide">
              <input
                type="checkbox"
                checked={form.published}
                disabled={saving}
                onChange={(e) =>
                  setForm({ ...form, published: e.target.checked })
                }
              />{" "}
              Publicar en el catálogo
            </label>
            <p className="wide" role="status">
              {notice}
            </p>
            <button className="primary wide" disabled={saving || uploading}>
              {uploading
                ? "Subiendo fotos…"
                : saving
                  ? "Guardando…"
                  : "Guardar propiedad"}
            </button>
            <button
              className="secondary wide"
              type="button"
              onClick={() => setPreview(form)}
            >
              Vista previa sin guardar
            </button>
          </form>
        </Modal>
      )}
      {discardChanges && (
        <Modal
          label="Descartar cambios"
          className="delete-confirmation"
          onClose={() => setDiscardChanges(false)}
          initialFocusRef={cancelDiscardRef}
          fallbackFocusRef={newPropertyRef}
        >
          <h2>¿Descartar los cambios sin guardar?</h2>
          <p>Los cambios de esta propiedad todavía no se guardaron.</p>
          <div className="confirmation-actions">
            <button
              ref={cancelDiscardRef}
              onClick={() => setDiscardChanges(false)}
            >
              Seguir editando
            </button>
            <button
              className="danger danger-solid"
              onClick={() => {
                editorVersion.current += 1;
                setForm(null);
                setDiscardChanges(false);
              }}
            >
              Descartar cambios
            </button>
          </div>
        </Modal>
      )}
      {deleteTarget && (
        <Modal
          label="Eliminar propiedad"
          className="delete-confirmation"
          onClose={() => setDeleteTarget(null)}
          busy={deleting}
          initialFocusRef={cancelDeleteRef}
          fallbackFocusRef={newPropertyRef}
        >
          <h2>¿Estás seguro de que deseás borrar esta propiedad?</h2>
          <p>
            <strong>{deleteTarget.title}</strong>
          </p>
          <p>
            Se eliminará del catálogo y de la administración. Esta acción no se
            puede deshacer.
          </p>
          {deleteError && <p role="alert">{deleteError}</p>}
          <div className="confirmation-actions">
            <button
              ref={cancelDeleteRef}
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancelar
            </button>
            <button
              className="danger danger-solid"
              disabled={deleting}
              onClick={removeProperty}
            >
              <Trash2 size={18} />{" "}
              {deleting ? "Eliminando…" : "Eliminar propiedad"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
