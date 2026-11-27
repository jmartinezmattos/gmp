import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  MapPin,
  BedDouble,
  Bath,
  Maximize,
  X,
  SlidersHorizontal,
  ChevronDown,
  Menu,
  Plus,
  Pencil,
  Trash2,
  Building2,
  Phone,
  Mail,
  MessageCircle,
  Home,
  KeyRound,
  Handshake,
  Instagram,
} from "lucide-react";
import "./style.css";
import properties from "./data/properties.json";
import PropertyGallery from "./PropertyGallery.jsx";
import PropertyImage from "./PropertyImage.jsx";
import { catalogUrl, defaults, readCatalogUrl } from "./catalog-url.js";
import instagram from "./data/instagram.json";

const STATIC_CATALOG = import.meta.env.VITE_CATALOG_SOURCE === "static";
const whatsapp = (message = "Hola, me gustaría consultar por una propiedad.") =>
  `https://wa.me/59894163486?text=${encodeURIComponent(message)}`;
const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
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
  published: true,
};
async function request(path, options = {}) {
  if (STATIC_CATALOG && path === "/api/properties")
    return structuredClone(properties);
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

export default function App() {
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
    [draftQuery, setDraftQuery] = useState(initialCatalog.query),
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
    [nav, setNav] = useState(false);
  const newPropertyRef = useRef();
  const cancelDeleteRef = useRef();
  const cancelDiscardRef = useRef();
  const initialForm = useRef("");
  const editorVersion = useRef(0);
  const authVersion = useRef(0);
  const routeIsAdmin = useRef(admin);
  const activeLoad = useRef(null);
  const selected =
    !admin &&
    items.find(
      (item) =>
        item.published &&
        (item.id === propertyKey || item.reference === propertyKey),
    );
  const filters = { operation, kind, neighborhood, beds, baths, query, sort };
  const filterControls = [
    ["operation", "operación", setOperation],
    ["kind", "tipo", setKind],
    ["neighborhood", "barrio", setNeighborhood],
    ["beds", "dormitorios", setBeds],
    ["baths", "baños", setBaths],
    [
      "query",
      "búsqueda",
      (value) => {
        setQuery(value);
        setDraftQuery(value);
      },
    ],
  ].filter(([key]) => filters[key] !== defaults[key]);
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
      setDraftQuery(state.query);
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
  function openProperty(property) {
    const key = property.reference || property.id;
    history.pushState({ gmpProperty: true }, "", catalogUrl(filters, key));
    setPropertyKey(key);
  }
  function closeProperty() {
    setPropertyKey("");
    history.replaceState({}, "", catalogUrl(filters) + location.hash);
  }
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
  function resetFilters() {
    setOperation(defaults.operation);
    setKind(defaults.kind);
    setNeighborhood(defaults.neighborhood);
    setBeds(defaults.beds);
    setBaths(defaults.baths);
    setQuery("");
    setDraftQuery("");
    setSort(defaults.sort);
  }
  const neighborhoods = [
    ...new Set(items.map((p) => p.location.split(",")[0].trim())),
  ].sort((a, b) => a.localeCompare(b, "es"));
  function lands() {
    setKind("Terreno");
    setOperation("Todas");
    setNeighborhood("Todos");
    setBeds("Todos");
    setBaths("Todos");
    setQuery("");
    setDraftQuery("");
    setNav(false);
    document
      .getElementById("propiedades")
      ?.scrollIntoView({ behavior: "smooth" });
  }
  let visible = items.filter(
    (p) =>
      (admin || p.published) &&
      (operation === "Todas" || p.operation === operation) &&
      (kind === "Todos" || p.kind === kind) &&
      (neighborhood === "Todos" ||
        p.location.split(",")[0].trim() === neighborhood) &&
      (beds === "Todos" ||
        (beds === "4+" ? p.bedrooms >= 4 : p.bedrooms === Number(beds))) &&
      (baths === "Todos" ||
        (baths === "3+" ? p.bathrooms >= 3 : p.bathrooms === Number(baths))) &&
      normalize(`${p.title} ${p.location}`).includes(normalize(query)),
  );
  if (sort !== "destacadas")
    visible = [...visible].sort(
      (a, b) =>
        (a.price == null) - (b.price == null) ||
        a.currency.localeCompare(b.currency) ||
        (sort === "menor" ? a.price - b.price : b.price - a.price),
    );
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
          <a
            href={admin ? "/#propiedades" : "#propiedades"}
            onClick={() => {
              if (admin) goAdmin(false);
              lands();
            }}
          >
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
      {admin ? (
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
          {logged && (
            <div className="admin-list">
              {items.map((p) => (
                <article key={p.id}>
                  <PropertyImage
                    src={p.image?.startsWith("/api/") ? API + p.image : p.image}
                    alt=""
                  />
                  <div className="admin-property-info">
                    <h3>{p.title}</h3>
                    <p>
                      {p.location} · {money(p)}
                    </p>
                    <small>{p.published ? "Publicada" : "Borrador"}</small>
                  </div>
                  <div className="admin-actions">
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
      ) : (
        <>
          <section className="hero" aria-labelledby="intro-title">
            <img
              className="hero-photo"
              src="/images/rambla-1280.webp"
              srcSet="/images/rambla-768.webp 768w, /images/rambla-1280.webp 1280w, /images/rambla-1672.webp 1672w"
              sizes="(max-width: 850px) 100vw, 53vw"
              width="1672"
              height="941"
              alt="Vista de la rambla de Montevideo al atardecer"
              fetchPriority="high"
            />
            <div className="hero-shade" />
            <div className="hero-content">
              <p className="hero-location">
                <span /> Gonzalo Martínez Propiedades
              </p>
              <h1 id="intro-title">
                Un lugar para
                <br />
                lo que viene.
              </h1>
              <p>
                Casas, apartamentos y tierras en La Paz, Canelones y Montevideo.
                Te acompañamos en cada decisión.
              </p>
              <a className="hero-link" href="#propiedades">
                Descubrí las propiedades <ArrowUpRight size={20} />
              </a>
            </div>
            <div className="hero-caption">
              <MapPin size={17} />
              <span>
                La Paz · Canelones · Montevideo
                <br />
                <strong>Propiedades con atención personal.</strong>
              </span>
            </div>
          </section>
          <section className="search-wrap" aria-label="Buscar propiedades">
            <form
              className="search-box"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(draftQuery);
                document
                  .getElementById("propiedades")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <div className="operation-tabs">
                {["Todas", "Venta", "Alquiler"].map((op) => (
                  <button
                    type="button"
                    key={op}
                    aria-pressed={op === operation}
                    className={op === operation ? "active" : ""}
                    onClick={() => setOperation(op)}
                  >
                    {op === "Todas"
                      ? "Explorar todo"
                      : op === "Venta"
                        ? "Comprar"
                        : "Alquilar"}
                  </button>
                ))}
              </div>
              <div className="search-fields">
                <label>
                  <span>¿Dónde estás buscando?</span>
                  <div className="input-icon">
                    <MapPin size={19} />
                    <input
                      placeholder="Barrio, ciudad o zona"
                      maxLength={160}
                      value={draftQuery}
                      onChange={(e) => setDraftQuery(e.target.value)}
                    />
                  </div>
                </label>
                <label>
                  <span>Tipo de propiedad</span>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value)}
                  >
                    {["Todos", "Apartamento", "Casa", "Terreno", "Local"].map(
                      (v) => (
                        <option key={v} value={v}>
                          {v === "Todos" ? "Todos los tipos" : v}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <button className="primary" type="submit">
                  <Search size={18} /> Buscar propiedades
                </button>
              </div>
            </form>
          </section>
          <main id="propiedades" tabIndex={-1}>
            <div className="section-head">
              <div>
                <p className="eyebrow">Nuestro catálogo</p>
                <h2>
                  {kind === "Terreno"
                    ? "Tierras con futuro."
                    : "Encontrá tu próximo lugar."}
                </h2>
              </div>
              <p>
                Cada búsqueda es distinta. <br />
                La tuya empieza por acá.
              </p>
            </div>
            <div
              className="advanced-filters"
              role="group"
              aria-label="Filtrar propiedades"
            >
              <label
                className={neighborhood !== "Todos" ? "filter-active" : ""}
              >
                <span className="filter-label">
                  <MapPin size={16} aria-hidden="true" /> Barrio
                </span>
                <span className="filter-select">
                  <select
                    value={neighborhood}
                    onChange={(e) => setNeighborhood(e.target.value)}
                  >
                    <option value="Todos">Todos los barrios</option>
                    {neighborhoods.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                  <ChevronDown size={18} aria-hidden="true" />
                </span>
              </label>
              <label className={beds !== "Todos" ? "filter-active" : ""}>
                <span className="filter-label">
                  <BedDouble size={16} aria-hidden="true" /> Dormitorios
                </span>
                <span className="filter-select">
                  <select
                    value={beds}
                    onChange={(e) => setBeds(e.target.value)}
                  >
                    {["Todos", "0", "1", "2", "3", "4+"].map((v) => (
                      <option key={v} value={v}>
                        {v === "0"
                          ? "Monoambiente"
                          : v === "Todos"
                            ? "Cualquiera"
                            : v}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={18} aria-hidden="true" />
                </span>
              </label>
              <label className={baths !== "Todos" ? "filter-active" : ""}>
                <span className="filter-label">
                  <Bath size={16} aria-hidden="true" /> Baños
                </span>
                <span className="filter-select">
                  <select
                    value={baths}
                    onChange={(e) => setBaths(e.target.value)}
                  >
                    {["Todos", "0", "1", "2", "3+"].map((v) => (
                      <option key={v} value={v}>
                        {v === "Todos" ? "Cualquiera" : v}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={18} aria-hidden="true" />
                </span>
              </label>
            </div>
            <div className="catalog-toolbar">
              <div className="pills">
                {["Todas", "Venta", "Alquiler"].map((op) => (
                  <button
                    key={op}
                    onClick={() => setOperation(op)}
                    className={operation === op ? "selected" : ""}
                  >
                    {op === "Todas"
                      ? "Todas"
                      : op === "Venta"
                        ? "En venta"
                        : "En alquiler"}
                  </button>
                ))}
              </div>
              <label className="sort">
                <SlidersHorizontal size={16} />
                <select
                  aria-label="Ordenar propiedades"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="destacadas">Orden del catálogo</option>
                  <option value="menor">Menor precio por moneda</option>
                  <option value="mayor">Mayor precio por moneda</option>
                </select>
              </label>
            </div>
            {filterControls.length > 0 && (
              <div className="filter-chips" aria-label="Filtros activos">
                {filterControls.map(([key, label, clear]) => (
                  <button
                    key={key}
                    aria-label={`Quitar filtro de ${label}`}
                    onClick={() => clear(defaults[key])}
                  >
                    {label}: {filters[key]} <X size={15} />
                  </button>
                ))}
                <button onClick={resetFilters}>
                  Limpiar todos los filtros
                </button>
              </div>
            )}
            <LoadState loading={loading} error={error} onRetry={() => load()} />
            {!loading && !error && propertyKey && !selected && (
              <p role="status">
                Esta propiedad no está disponible.{" "}
                <button onClick={closeProperty}>Volver al catálogo</button>
              </p>
            )}
            <p className="result-count">
              {visible.length}{" "}
              {visible.length === 1 ? "propiedad" : "propiedades"} para
              descubrir
            </p>
            <div className="grid">
              {visible.map((p) => (
                <article className="card" key={p.id}>
                  <div className="card-media">
                    <button
                      className="card-image"
                      onClick={() => openProperty(p)}
                      aria-label={`Ver ${p.title}`}
                    >
                      <PropertyImage
                        src={
                          p.image?.startsWith("/api/") ? API + p.image : p.image
                        }
                        alt=""
                        loading="lazy"
                      />
                    </button>
                    <span className="badge" aria-hidden="true">
                      {p.operation === "Venta"
                        ? "En venta"
                        : p.operation === "Alquiler"
                          ? "En alquiler"
                          : "En pozo"}
                    </span>
                    <span className="photo-count" aria-hidden="true">
                      {p.images?.length
                        ? `${p.images.length} ${p.images.length === 1 ? "foto" : "fotos"}`
                        : p.kind}
                    </span>
                  </div>
                  <div className="card-body">
                    <span className="sr-only">
                      {p.operation} · {p.kind}
                    </span>
                    <p className="location">
                      <MapPin size={13} />
                      {p.location}
                    </p>
                    <h3>
                      <button onClick={() => openProperty(p)}>{p.title}</button>
                    </h3>
                    <p className="price">
                      {money(p)}
                      {p.operation === "Alquiler" && <small> / mes</small>}
                    </p>
                    <div className="features">
                      {p.kind !== "Terreno" && (
                        <>
                          <span>
                            <BedDouble size={16} />
                            {p.bedrooms} dorm.
                          </span>
                          <span>
                            <Bath size={16} />
                            {p.bathrooms == null
                              ? "Baños a consultar"
                              : `${p.bathrooms} ${p.bathrooms === 1 ? "baño" : "baños"}`}
                          </span>
                        </>
                      )}
                      <span>
                        <Maximize size={15} />
                        {p.area != null
                          ? `${p.area.toLocaleString("es-UY")} m²`
                          : "Superficie a consultar"}
                      </span>
                      <button
                        aria-label={`Ver ficha de ${p.title}`}
                        onClick={() => openProperty(p)}
                      >
                        <ArrowUpRight size={20} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {!loading && !error && !visible.length && (
              <div className="state">
                <Building2 />
                <h3>No encontramos propiedades con esos filtros.</h3>
                <button onClick={resetFilters}>
                  Ver todas las propiedades
                </button>
              </div>
            )}
          </main>
          <section
            className="owner-section"
            id="propietarios"
            aria-labelledby="owner-title"
          >
            <div className="owner-copy">
              <p className="section-kicker">Tu propiedad, nuestro compromiso</p>
              <h2 id="owner-title">
                Una buena conversación.
                <br />
                El comienzo de tu próxima operación.
              </h2>
              <p>
                Si estás pensando en vender o alquilar, contanos sobre tu
                propiedad. Te acompañamos para encontrar el camino que mejor se
                adapte a vos.
              </p>
              <a
                className="primary"
                href={whatsapp(
                  "Hola, tengo una propiedad para vender o alquilar y quisiera asesoramiento.",
                )}
                target="_blank"
                rel="noreferrer"
              >
                Quiero vender o alquilar <ArrowUpRight size={18} />
              </a>
            </div>
            <img
              src={instagram.assets.interior.image}
              alt="Comedor abierto al jardín, fotografiado por GMP"
              loading="lazy"
            />
          </section>
          <section
            className="about"
            id="nosotros"
            aria-labelledby="about-title"
          >
            <div>
              <p className="section-kicker">Gonzalo Martínez Propiedades</p>
              <h2 id="about-title">
                Conocemos la zona.
                <br />
                Nos importa tu historia.
              </h2>
              <p>
                Desde La Paz y Montevideo, te acompañamos en la compra, venta o
                alquiler de tu propiedad. Con un trato directo y el tiempo que
                cada decisión necesita.
              </p>
              <a className="text-link" href="#contacto">
                Conversemos sobre lo que buscás <ArrowUpRight size={18} />
              </a>
            </div>
            <div className="service-list">
              <div>
                <Home />
                <span>
                  <h3>Compra y venta</h3>
                  <p>Un lugar para vivir. Una oportunidad para invertir.</p>
                </span>
              </div>
              <div>
                <KeyRound />
                <span>
                  <h3>Alquileres</h3>
                  <p>Conectamos propiedades con nuevas historias.</p>
                </span>
              </div>
              <div>
                <Handshake />
                <span>
                  <h3>Asesoramiento cercano</h3>
                  <p>Escuchamos lo que necesitás, de principio a fin.</p>
                </span>
              </div>
            </div>
          </section>
          <section
            className="instagram-section"
            id="instagram"
            aria-labelledby="instagram-title"
          >
            <div className="instagram-heading">
              <div>
                <p className="instagram-label">
                  <Instagram size={20} /> Instagram de GMP
                </p>
                <h2 id="instagram-title">Seguinos en Instagram.</h2>
                <p>
                  Recorridos y detalles de las propiedades que compartimos en
                  nuestra cuenta oficial.
                </p>
              </div>
              <a
                className="instagram-profile"
                href={instagram.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>{instagram.handle}</span>
                <ArrowUpRight size={19} />
              </a>
            </div>
            <div className="instagram-gallery">
              {[
                ["entrance", "Entrada de una vivienda con fachada terracota"],
                ["garden", "Casa con jardín y techo de tejas"],
                ["brick", "Vivienda con fachada de ladrillo visto"],
              ].map(([key, description]) => (
                <a
                  key={key}
                  href={instagram.assets[key].sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Ver en Instagram: ${description}`}
                >
                  <img
                    src={instagram.assets[key].image}
                    alt={description}
                    width="640"
                    height="640"
                    loading="lazy"
                  />
                  <span className="instagram-photo-link">
                    <Instagram size={16} />
                    <ArrowUpRight size={18} />
                  </span>
                </a>
              ))}
            </div>
          </section>
          <section
            className="contact-section"
            id="contacto"
            aria-labelledby="contact-title"
          >
            <div>
              <p className="section-kicker">Estamos cerca</p>
              <h2 id="contact-title">Hablemos de tu próximo paso.</h2>
              <p>Contanos qué estás buscando. Te ayudamos a encontrarlo.</p>
              <a
                className="primary"
                href={whatsapp()}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={19} /> Escribinos por WhatsApp
              </a>
            </div>
            <div className="contact-details">
              <a href="tel:+59894163486">
                <Phone size={18} />
                <span>094 163 486 / 094 952 668</span>
              </a>
              <a href="mailto:info@gonzalomartinez.com.uy">
                <Mail size={18} />
                <span>info@gonzalomartinez.com.uy</span>
              </a>
              <a
                href={instagram.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Instagram size={18} />
                <span>
                  <strong>Instagram oficial</strong>
                  {instagram.handle}
                </span>
              </a>
              <div>
                <MapPin size={18} />
                <span>
                  <strong>La Paz, Canelones</strong>Batlle y Ordóñez 396
                </span>
              </div>
              <div>
                <MapPin size={18} />
                <span>
                  <strong>Parque Batlle, Montevideo</strong>Br. Artigas 1522
                </span>
              </div>
            </div>
          </section>
        </>
      )}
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
      {!admin && (
        <aside aria-label="Contacto rápido">
          <a
            className="whatsapp-float"
            href={whatsapp()}
            target="_blank"
            rel="noreferrer"
            aria-label="Consultar por WhatsApp"
          >
            <MessageCircle size={25} />
          </a>
        </aside>
      )}
      {selected && (
        <Modal label={selected.title} onClose={closeProperty}>
          <PropertyGallery key={selected.id} property={selected} api={API} />
          <div className="detail-body">
            <p className="eyebrow">
              {selected.operation} · {selected.kind}
            </p>
            <h2>{selected.title}</h2>
            <p>{selected.location}</p>
            <p className="price">{money(selected)}</p>
            <p className="property-reference">
              Referencia: {selected.reference || selected.id}
            </p>
            <p>
              {selected.bedrooms != null &&
                selected.kind !== "Terreno" &&
                `${selected.bedrooms} dormitorios · `}
              {selected.bathrooms != null &&
                `${selected.bathrooms} ${selected.bathrooms === 1 ? "baño" : "baños"} · `}
              {selected.area != null
                ? `${selected.area.toLocaleString("es-UY")} m²${selected.areaLabel === "Superficie edificada" ? " edificados" : ""}`
                : "Superficie a consultar"}
            </p>
            {selected.landArea != null &&
              selected.landArea !== selected.area && (
                <p>Terreno: {selected.landArea.toLocaleString("es-UY")} m²</p>
              )}
            <p>{selected.description}</p>
            <a
              className="primary"
              href={whatsapp(
                `Hola, quisiera consultar por ${selected.title} en ${selected.location}. Referencia: ${selected.reference || selected.id}. ${location.origin}${catalogUrl({}, selected.reference || selected.id)}`,
              )}
              target="_blank"
              rel="noreferrer"
            >
              Consultar por esta propiedad <ArrowUpRight size={18} />
            </a>
            <small>
              Consultá disponibilidad y condiciones con nuestro equipo.
            </small>
            {selected.sourceDetails?.length > 0 && (
              <details className="property-details">
                <summary>Ver características completas</summary>
                <dl>
                  {selected.sourceDetails.map((field, index) => (
                    <div key={`${field.section}-${field.label}-${index}`}>
                      <dt>{field.label.toLocaleLowerCase("es-UY")}</dt>
                      <dd>{field.value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            {selected.sourceUrl && (
              <a
                className="text-link"
                href={selected.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Ver publicación original <ArrowUpRight size={16} />
              </a>
            )}
          </div>
        </Modal>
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
              ["location", "Barrio y ciudad", "text"],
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
