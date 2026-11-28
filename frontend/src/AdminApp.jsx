import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  MapPin,
  X,
  Menu,
  Plus,
  Pencil,
  Trash2,
  Phone,
  Instagram,
} from "lucide-react";
import "./style.css";
import AdminWorkspace from "./AdminWorkspace.jsx";
import PropertyDetail from "./PropertyDetail.jsx";
import PreviewDialog from "./Modal.jsx";
import PropertyImage from "./PropertyImage.jsx";
import { catalogUrl, readCatalogUrl } from "./catalog-url.js";
import instagram from "./data/instagram.json";

const STATIC_CATALOG = import.meta.env.VITE_CATALOG_SOURCE === "static";
const API = import.meta.env.VITE_API_URL || "";
const money = (p) =>
  p.price == null
    ? "Consultar precio"
    : `${p.currency === "USD" ? "USD" : "$"} ${Number(p.price).toLocaleString("es-UY")}`;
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
async function request(path, options = {}) {
  if (STATIC_CATALOG && path === "/api/properties")
    return structuredClone((await import("./data/properties.json")).default);
  const response = await fetch(API + path, options);
  if (!response.ok) {
    let error;
    try {
      error = await response.json();
    } catch {
      // A non-JSON API error falls back to the status-based message below.
    }
    throw new Error(
      typeof error?.detail === "string"
        ? error.detail
        : `No pudimos completar la solicitud (${response.status}).`,
    );
  }
  return response.status === 204 ? null : response.json();
}
const propertyImages = (property) =>
  [...new Set([property.image, ...(property.images || [])])].filter(Boolean);
function LoadState({ loading, error, onRetry }) {
  return (
    <>
      {loading && (
        <p className="state" role="status">
          Cargando propiedades…
        </p>
      )}
      {error && (
        <div className="state" role="alert">
          <p>{error}</p>
          <button onClick={onRetry}>Reintentar</button>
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

function BrandMark() {
  return (
    <>
      <img src={instagram.assets.profile.image} alt="" width="64" height="64" />
      <span className="brand-name">
        Gonzalo Martínez
        <span>Propiedades</span>
      </span>
    </>
  );
}

export default function AdminApp() {
  const initialCatalog = useRef(readCatalogUrl()).current;
  const [items, setItems] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [operation, setOperation] = useState(initialCatalog.operation),
    [kind, setKind] = useState(initialCatalog.kind),
    [neighborhood, setNeighborhood] = useState(initialCatalog.neighborhood),
    [beds, setBeds] = useState(initialCatalog.beds),
    [baths, setBaths] = useState(initialCatalog.baths),
    [query, setQuery] = useState(initialCatalog.query),
    [sort, setSort] = useState(initialCatalog.sort),
    [propertyKey, setPropertyKey] = useState(initialCatalog.property),
    [admin, setAdmin] = useState(location.pathname === "/admin"),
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
    [nav, setNav] = useState(false),
    [preview, setPreview] = useState(null);
  const newPropertyRef = useRef();
  const cancelDeleteRef = useRef();
  const cancelDiscardRef = useRef();
  const initialForm = useRef("");
  const editorVersion = useRef(0);
  const authVersion = useRef(0);
  const routeIsAdmin = useRef(admin);
  const activeLoad = useRef(null);
  const filters = { operation, kind, neighborhood, beds, baths, query, sort };
  const dirty = form && JSON.stringify(form) !== initialForm.current;
  const load = useCallback(async (privateView = false, credential = "") => {
    activeLoad.current?.abort();
    const controller = new AbortController();
    activeLoad.current = controller;
    setLoading(true);
    setError("");
    try {
      const result = await request(
        privateView ? "/api/admin/properties" : "/api/properties",
        {
          signal: controller.signal,
          ...(privateView
            ? { headers: { Authorization: `Bearer ${credential}` } }
            : {}),
        },
      );
      if (controller.signal.aborted) return;
      setItems(result);
      if (privateView) setLogged(true);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
    return () => activeLoad.current?.abort();
  }, [load]);
  const endSession = useCallback(() => {
    authVersion.current += 1;
    editorVersion.current += 1;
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
    load();
  }, [load]);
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
      await load(true, session.access_token);
    } catch (e) {
      if (authVersion.current !== version) return;
      setError(e.message);
      setPassword("");
    } finally {
      if (authVersion.current === version) setLoading(false);
    }
  }
  function goAdmin(value) {
    if (!value) {
      location.assign("/");
      return;
    }
    setNav(false);
    if (value === routeIsAdmin.current) return;
    routeIsAdmin.current = value;
    setAdmin(value);
    setError("");
    setPropertyKey("");
    history.pushState({}, "", value ? "/admin" : catalogUrl(filters));
    endSession();
  }
  useEffect(() => {
    const pop = () => {
      const nextAdmin = location.pathname === "/admin";
      if (nextAdmin !== routeIsAdmin.current) {
        routeIsAdmin.current = nextAdmin;
        setAdmin(nextAdmin);
        endSession();
      }
      const state = readCatalogUrl();
      setOperation(state.operation);
      setKind(state.kind);
      setNeighborhood(state.neighborhood);
      setBeds(state.beds);
      setBaths(state.baths);
      setQuery(state.query);
      setSort(state.sort);
      setPropertyKey(state.property);
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [endSession]);
  useEffect(() => {
    if (!admin)
      history.replaceState(
        history.state,
        "",
        catalogUrl(
          { operation, kind, neighborhood, beds, baths, query, sort },
          propertyKey,
        ) + location.hash,
      );
  }, [
    admin,
    operation,
    kind,
    neighborhood,
    beds,
    baths,
    query,
    sort,
    propertyKey,
  ]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);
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
      await load(true, token);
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
      setDeleteTarget(null);
      setNotice("Propiedad eliminada correctamente.");
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleting(false);
    }
  }
  return (
    <>
      <a className="skip-link" href={admin ? "#admin-content" : "#propiedades"}>
        Saltar al contenido
      </a>
      <aside className="topbar" aria-label="Ubicación y teléfono">
        <div>
          <span>
            <MapPin size={13} /> La Paz · Canelones · Montevideo
          </span>
          <a href="tel:+59894163486">
            <Phone size={13} /> 094 163 486
          </a>
        </div>
      </aside>
      <header className="site-header">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            goAdmin(false);
          }}
          title="Volver al inicio"
        >
          <BrandMark />
        </a>
        <button
          className="mobile-menu"
          onClick={() => setNav(!nav)}
          aria-label="Menú"
          aria-expanded={nav}
        >
          {nav ? <X /> : <Menu />}
        </button>
        <nav className={nav ? "open" : ""} aria-label="Navegación principal">
          <a
            href={admin ? "/#propiedades" : "#propiedades"}
            onClick={() => goAdmin(false)}
          >
            Propiedades
          </a>
          <a
            href={admin ? "/#nosotros" : "#nosotros"}
            onClick={() => {
              if (admin) goAdmin(false);
              setNav(false);
            }}
          >
            Nosotros
          </a>
          <a href="/?kind=Terreno#propiedades" onClick={() => setNav(false)}>
            Tierras para desarrollos
          </a>
          <a
            className="nav-contact"
            href={admin ? "/#contacto" : "#contacto"}
            onClick={() => {
              if (admin) goAdmin(false);
              setNav(false);
            }}
          >
            Hablemos <ArrowUpRight size={17} />
          </a>
          <a
            className="nav-instagram"
            href={instagram.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram oficial de GMP"
            onClick={() => setNav(false)}
          >
            <Instagram size={20} /> <span>Instagram</span>
          </a>
        </nav>
      </header>

      <main className="admin" id="admin-content" tabIndex={-1}>
        <div className="section-head">
          <div>
            <p className="eyebrow">Espacio privado</p>
            <h1>Administrar propiedades</h1>
          </div>
          {logged && (
            <button
              ref={newPropertyRef}
              className="primary"
              onClick={() => {
                openEditor(empty);
              }}
            >
              <Plus size={18} /> Nueva propiedad
            </button>
          )}
        </div>
        <p>Publica, edita y decide qué propiedades mostrar en tu catálogo.</p>
        {logged && (
          <button className="contact" onClick={endSession}>
            Cerrar sesión
          </button>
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
            <small>
              Acceso exclusivo para administradores. La sesión dura una hora.
            </small>
          </form>
        )}
        <LoadState
          loading={loading}
          error={error}
          onRetry={() => load(admin && logged, token)}
        />
        {notice && !form && <p role="status">{notice}</p>}
        {logged && <AdminWorkspace token={token} />}
        {logged && (
          <div className="admin-list">
            {items.map((p) => (
              <article key={p.id}>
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
                    onClick={() => setPreview(p)}
                    aria-label={`Vista previa de ${p.title}`}
                  >
                    Vista previa
                  </button>
                  <button
                    onClick={() => {
                      openEditor(p);
                    }}
                    aria-label={`Editar ${p.title}`}
                  >
                    <Pencil size={18} /> Editar
                  </button>
                  <button
                    className="danger"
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
      <footer>
        <div className="footer-main">
          <a className="brand" href="/" title="Volver al inicio">
            <BrandMark />
          </a>
          <p>Propiedades. Personas. Nuevos comienzos.</p>
          <div className="footer-links">
            <a
              href={instagram.profileUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Instagram size={18} /> Instagram
            </a>
            <a
              href={admin ? "/#propiedades" : "#propiedades"}
              onClick={() => goAdmin(false)}
            >
              Explorá las propiedades <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Gonzalo Martínez Propiedades</span>
          <span>La Paz y Montevideo, Uruguay</span>
          <button onClick={() => goAdmin(!admin)}>
            {admin ? "Volver al sitio" : "Administración"}{" "}
            <ArrowUpRight size={14} />
          </button>
        </div>
      </footer>
      {preview && (
        <PreviewDialog
          label="Vista previa privada"
          onClose={() => setPreview(null)}
        >
          <PropertyDetail
            property={preview}
            origin={location.origin}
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
            {[
              ["title", "Título", "text"],
              ["location", "Ubicación (texto de publicación)", "text"],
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
                Completá únicamente datos confirmados. Ubicación conserva el
                texto original; localidad y barrio son campos diferentes. Una
                ubicación aproximada se redondea antes de publicarse. Vendidas y
                alquiladas salen del catálogo público.
              </p>
              <div className="editor-extra-fields">
                {[
                  ["reference", "Referencia comercial", "text"],
                  ["department", "Departamento", "text"],
                  ["city", "Localidad / ciudad", "text"],
                  ["neighborhood", "Barrio confirmado (opcional)", "text"],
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
    </>
  );
}
