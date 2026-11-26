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
  Menu,
  Plus,
  Pencil,
  Building2,
  Phone,
  Mail,
  MessageCircle,
  Home,
  KeyRound,
  Handshake,
} from "lucide-react";
import "./style.css";
import properties from "./data/properties.json";
import PropertyGallery from "./PropertyGallery.jsx";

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
  return response.json();
}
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
function Modal({ children, onClose, label }) {
  const ref = useRef();
  useEffect(() => {
    const previous = document.activeElement;
    ref.current.showModal();
    return () => previous?.focus();
  }, []);
  return (
    <dialog ref={ref} onCancel={onClose} aria-label={label}>
      <button className="close" onClick={onClose} aria-label="Cerrar">
        <X />
      </button>
      {children}
    </dialog>
  );
}
export default function App() {
  const [items, setItems] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [operation, setOperation] = useState("Todas"),
    [kind, setKind] = useState("Todos"),
    [neighborhood, setNeighborhood] = useState("Todos"),
    [beds, setBeds] = useState("Todos"),
    [baths, setBaths] = useState("Todos"),
    [query, setQuery] = useState(""),
    [draftQuery, setDraftQuery] = useState(""),
    [sort, setSort] = useState("destacadas"),
    [selected, setSelected] = useState(null),
    [admin, setAdmin] = useState(location.pathname === "/admin"),
    [token, setToken] = useState(""),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [sessionExpires, setSessionExpires] = useState(0),
    [logged, setLogged] = useState(false),
    [form, setForm] = useState(null),
    [saving, setSaving] = useState(false),
    [notice, setNotice] = useState(""),
    [nav, setNav] = useState(false);
  const load = useCallback(async (privateView = false, credential = "") => {
    setLoading(true);
    setError("");
    try {
      setItems(
        await request(
          privateView ? "/api/admin/properties" : "/api/properties",
          privateView
            ? { headers: { Authorization: `Bearer ${credential}` } }
            : {},
        ),
      );
      if (privateView) setLogged(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const endSession = useCallback(() => {
    setLogged(false);
    setToken("");
    setPassword("");
    setSessionExpires(0);
    setForm(null);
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
    setLoading(true);
    setError("");
    try {
      const session = await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      setToken(session.access_token);
      setPassword("");
      setSessionExpires(Date.now() + session.expires_in * 1000);
      await load(true, session.access_token);
    } catch (e) {
      setError(e.message);
      setPassword("");
    } finally {
      setLoading(false);
    }
  }
  function goAdmin(value) {
    setAdmin(value);
    setError("");
    setNav(false);
    history.pushState({}, "", value ? "/admin" : "/");
    if (!value) {
      setLogged(false);
      setToken("");
      load();
    }
  }
  useEffect(() => {
    const pop = () => {
      setAdmin(location.pathname === "/admin");
      setLogged(false);
      setToken("");
      load();
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [load]);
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
      setForm(null);
      setNotice("Propiedad guardada correctamente.");
      await load(true, token);
    } catch (e) {
      setNotice(e.message);
    } finally {
      setSaving(false);
    }
  }
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    setSaving(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const result = await request("/api/admin/images", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: data,
      });
      setForm((f) => ({
        ...f,
        image: result.url,
        images: [
          result.url,
          ...(f.images || []).filter((url) => url !== result.url),
        ],
      }));
      setNotice("Foto subida. Guarda la propiedad para publicarla.");
    } catch (e) {
      setNotice(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <div className="topbar">
        <div>
          <span>
            <MapPin size={13} /> La Paz · Canelones · Montevideo
          </span>
          <a href="tel:+59894163486">
            <Phone size={13} /> 094 163 486
          </a>
        </div>
      </div>
      <header className="site-header">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            goAdmin(false);
          }}
          aria-label="GMP — Gonzalo Martínez Propiedades, inicio"
        >
          <img
            src="/brand.svg"
            alt="GMP Gonzalo Martínez Propiedades"
            width="244"
            height="60"
          />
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
          <a href="/#propiedades" onClick={() => goAdmin(false)}>
            Propiedades
          </a>
          <a
            href="/#nosotros"
            onClick={() => {
              if (admin) goAdmin(false);
              setNav(false);
            }}
          >
            Nosotros
          </a>
          <a
            href="/#tierras"
            onClick={() => {
              if (admin) goAdmin(false);
              setNav(false);
            }}
          >
            Tierras para desarrollos
          </a>
          <a
            className="nav-contact"
            href="/#contacto"
            onClick={() => {
              if (admin) goAdmin(false);
              setNav(false);
            }}
          >
            Hablemos <ArrowUpRight size={17} />
          </a>
        </nav>
      </header>
      {admin ? (
        <main className="admin">
          <div className="section-head">
            <div>
              <p className="eyebrow">ESPACIO PRIVADO</p>
              <h1>Administrar propiedades</h1>
            </div>
            {logged && (
              <button
                className="primary"
                onClick={() => {
                  setNotice("");
                  setForm({ ...empty });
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
                  <img
                    src={p.image.startsWith("/api/") ? API + p.image : p.image}
                    alt=""
                  />
                  <div>
                    <h3>{p.title}</h3>
                    <p>
                      {p.location} · {money(p)}
                    </p>
                    <small>{p.published ? "Publicada" : "Borrador"}</small>
                  </div>
                  <button
                    onClick={() => {
                      setNotice("");
                      setForm({ ...p });
                    }}
                    aria-label={`Editar ${p.title}`}
                  >
                    <Pencil size={18} /> Editar
                  </button>
                </article>
              ))}
            </div>
          )}
        </main>
      ) : (
        <>
          <section className="hero">
            <img
              className="hero-photo"
              src="/images/hero.jpg"
              alt="Casa luminosa con jardín y espacios abiertos"
              fetchPriority="high"
            />
            <div className="hero-shade" />
            <div className="hero-content">
              <p className="hero-location">
                <span /> Cerca de vos, en cada paso.
              </p>
              <h1>
                Un nuevo lugar.
                <br />
                La misma confianza.
              </h1>
              <p>
                Encontrá tu próxima casa, tu nueva inversión
                <br className="desktop" /> o el espacio donde empieza lo que
                viene.
              </p>
              <a className="hero-link" href="#propiedades">
                Descubrí las propiedades <ArrowUpRight size={20} />
              </a>
            </div>
            <div className="hero-caption">
              <MapPin size={17} />
              <span>
                Tu próximo capítulo,
                <br />
                <strong>más cerca de lo que imaginás.</strong>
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
                {["Todas", "Venta", "Alquiler", "En pozo"].map((op) => (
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
                        : op === "Alquiler"
                          ? "Alquilar"
                          : "En pozo"}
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
          <main id="propiedades">
            <div className="section-head">
              <div>
                <p className="eyebrow">Una selección para vos</p>
                <h2>
                  {kind === "Terreno"
                    ? "Tierras con futuro."
                    : "Lugares para empezar algo nuevo."}
                </h2>
              </div>
              <p>
                Cada búsqueda es distinta.
                <br />
                La tuya empieza por acá.
              </p>
            </div>
            <div className="advanced-filters">
              <label>
                Barrio
                <select
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                >
                  <option value="Todos">Todos los barrios</option>
                  {neighborhoods.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Dormitorios
                <select value={beds} onChange={(e) => setBeds(e.target.value)}>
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
              </label>
              <label>
                Baños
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
              </label>
            </div>
            <div className="catalog-toolbar">
              <div className="pills">
                {["Todas", "Venta", "Alquiler", "En pozo"].map((op) => (
                  <button
                    key={op}
                    onClick={() => setOperation(op)}
                    className={operation === op ? "selected" : ""}
                  >
                    {op === "Todas"
                      ? "Todas"
                      : op === "Venta"
                        ? "En venta"
                        : op === "Alquiler"
                          ? "En alquiler"
                          : "En pozo"}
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
                  <option value="destacadas">Destacadas primero</option>
                  <option value="menor">Menor precio por moneda</option>
                  <option value="mayor">Mayor precio por moneda</option>
                </select>
              </label>
            </div>
            {query && (
              <p>
                Resultados para “{query}”{" "}
                <button
                  onClick={() => {
                    setQuery("");
                    setDraftQuery("");
                  }}
                >
                  Limpiar búsqueda
                </button>
              </p>
            )}
            <LoadState loading={loading} error={error} onRetry={() => load()} />
            <p className="result-count">
              {visible.length}{" "}
              {visible.length === 1 ? "propiedad" : "propiedades"} para
              descubrir
            </p>
            <div className="grid">
              {visible.map((p) => (
                <article className="card" key={p.id}>
                  <button
                    className="card-image"
                    onClick={() => setSelected(p)}
                    aria-label={`Ver ${p.title}`}
                  >
                    <img
                      src={
                        p.image.startsWith("/api/") ? API + p.image : p.image
                      }
                      alt={`${p.kind} en ${p.location}`}
                      loading="lazy"
                    />
                    <span className="badge">
                      {p.operation === "Venta"
                        ? "En venta"
                        : p.operation === "Alquiler"
                          ? "En alquiler"
                          : "En pozo"}
                    </span>
                    <span className="photo-count">
                      {p.images?.length
                        ? `${p.images.length} ${p.images.length === 1 ? "foto" : "fotos"}`
                        : p.kind}
                    </span>
                  </button>
                  <div className="card-body">
                    <p className="location">
                      <MapPin size={13} />
                      {p.location}
                    </p>
                    <h3>
                      <button onClick={() => setSelected(p)}>{p.title}</button>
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
                            {p.bathrooms} {p.bathrooms === 1 ? "baño" : "baños"}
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
                        onClick={() => setSelected(p)}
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
                <button
                  onClick={() => {
                    setOperation("Todas");
                    setKind("Todos");
                    setNeighborhood("Todos");
                    setBeds("Todos");
                    setBaths("Todos");
                    setQuery("");
                    setDraftQuery("");
                  }}
                >
                  Ver todas las propiedades
                </button>
              </div>
            )}
          </main>
          <section className="owner-section" id="propietarios">
            <div className="owner-copy">
              <p className="section-kicker">Tu propiedad, nuestro compromiso</p>
              <h2>
                El próximo paso de tu
                <br />
                propiedad empieza con
                <br />
                una buena conversación.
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
              src="/images/owners.jpg"
              alt="Interior luminoso de una vivienda con materiales naturales"
              loading="lazy"
            />
          </section>
          <section className="about" id="nosotros">
            <div>
              <p className="section-kicker">Gonzalo Martínez Propiedades</p>
              <h2>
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
          <section className="lands" id="tierras">
            <div>
              <p className="section-kicker">Terrenos y oportunidades</p>
              <h2>Espacio para tus próximos proyectos.</h2>
              <p>
                Explorá terrenos para construir o invertir en Canelones y
                Montevideo.
              </p>
            </div>
            <button className="outline-button" onClick={lands}>
              Explorar tierras para desarrollos <ArrowUpRight size={18} />
            </button>
          </section>
          <section className="contact-section" id="contacto">
            <div>
              <p className="section-kicker">Estamos cerca</p>
              <h2>Hablemos de tu próximo paso.</h2>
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
          <a className="brand" href="/">
            <img
              src="/brand.svg"
              alt="GMP Gonzalo Martínez Propiedades"
              width="244"
              height="60"
              loading="lazy"
            />
          </a>
          <p>Propiedades. Personas. Nuevos comienzos.</p>
          <a href="/#propiedades" onClick={() => goAdmin(false)}>
            Explorá las propiedades <ArrowUpRight size={16} />
          </a>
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
        <a
          className="whatsapp-float"
          href={whatsapp()}
          target="_blank"
          rel="noreferrer"
          aria-label="Consultar por WhatsApp"
        >
          <MessageCircle size={25} />
        </a>
      )}
      {selected && (
        <Modal label={selected.title} onClose={() => setSelected(null)}>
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
                `Hola, quisiera consultar por ${selected.title} en ${selected.location}. Referencia: ${selected.id}`,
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
          onClose={() => !saving && setForm(null)}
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
              ["operation", "Operación", ["Venta", "Alquiler", "En pozo"]],
              ["kind", "Tipo", ["Apartamento", "Casa", "Terreno", "Local"]],
              ["currency", "Moneda", ["USD", "UYU"]],
            ].map(([key, label, options]) => (
              <label key={key}>
                {label}
                <select
                  value={form[key]}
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
                onChange={(e) => setForm({ ...form, image: e.target.value })}
              />
            </label>
            <label className="wide">
              Subir foto (JPEG/PNG/WebP, máximo 5 MB)
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={upload}
                disabled={saving}
              />
            </label>
            <label className="check wide">
              <input
                type="checkbox"
                checked={form.published}
                onChange={(e) =>
                  setForm({ ...form, published: e.target.checked })
                }
              />{" "}
              Publicar en el catálogo
            </label>
            <p className="wide" role="status">
              {notice}
            </p>
            <button className="primary wide" disabled={saving}>
              {saving ? "Guardando…" : "Guardar propiedad"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
