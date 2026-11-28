import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ArrowUpRight, MapPin, MessageCircle, Search } from "lucide-react";
import "./style.css";
import "./fonts.css";
import "./commerce.css";
import { request } from "./api.js";
import { catalogUrl, defaults, readCatalogUrl } from "./catalog-url.js";
import {
  filterError,
  filterProperties,
  locality,
  propertyKey,
  readRoute,
  slug,
  whatsapp,
} from "./property-utils.js";
import { readFavorites, writeFavorites } from "./favorites.js";
import {
  observeVitals,
  setStatisticsAllowed,
  statisticsAllowed,
  track,
} from "./analytics.js";
import { SiteFooter, SiteHeader } from "./SiteLayout.jsx";
import { HomeSections, OwnerPage, PrivacyPage } from "./ContentPages.jsx";
import CatalogFilters from "./CatalogFilters.jsx";
import PropertyCard from "./PropertyCard.jsx";
import PropertyDetail from "./PropertyDetail.jsx";
import Modal from "./Modal.jsx";

const AdminApp = lazy(() => import("./AdminApp.jsx"));

export default function App({ initialData = null, initialUrl = "" }) {
  const initial = useRef(
    new URL(initialUrl || globalThis.location?.href || "http://localhost/"),
  ).current;
  const [route, setRoute] = useState(() => readRoute(initial.pathname));
  const [items, setItems] = useState(initialData?.properties || []);
  const [config, setConfig] = useState(
    initialData?.config || { leadsEnabled: false, retentionDays: 90 },
  );
  const [filters, setFilters] = useState(() => readCatalogUrl(initial.search));
  const [draftQuery, setDraftQuery] = useState(
    () => readCatalogUrl(initial.search).query,
  );
  const [modalKey, setModalKey] = useState(
    () => readCatalogUrl(initial.search).property,
  );
  const [detail, setDetail] = useState(initialData?.property || null);
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(
    !initialData && route.type !== "admin",
  );
  const [error, setError] = useState(initialData?.error || "");
  const [favorites, setFavorites] = useState([]);
  const [favoriteNotice, setFavoriteNotice] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [statistics, setStatistics] = useState(false);
  const [catalogRequest, setCatalogRequest] = useState(0);
  const activeLoad = useRef();
  const viewed = useRef("");
  const wanted = route.type === "property" ? route.key : modalKey;
  const selected =
    detail && (propertyKey(detail) === wanted || detail.id === wanted)
      ? detail
      : null;

  const load = useCallback(async () => {
    activeLoad.current?.abort();
    const controller = new AbortController();
    activeLoad.current = controller;
    setLoading(true);
    setError("");
    try {
      const [catalog, settings] = await Promise.all([
        request("/api/catalog", { signal: controller.signal }),
        request("/api/site-config", { signal: controller.signal }).catch(
          () => ({ leadsEnabled: false, retentionDays: 90 }),
        ),
      ]);
      if (controller.signal.aborted) return;
      if (!Array.isArray(catalog))
        throw new Error("No pudimos leer el catálogo. Intentá nuevamente.");
      setItems(catalog);
      setConfig(settings);
    } catch (e) {
      if (!controller.signal.aborted) setError(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (route.type !== "admin" && (!initialData || catalogRequest > 0)) load();
    return () => activeLoad.current?.abort();
  }, [load, initialData, catalogRequest, route.type]);
  useEffect(() => {
    const restore = () => {
      const next = readCatalogUrl();
      setFilters(next);
      setDraftQuery(next.query);
      setModalKey(next.property);
      setRoute(readRoute(location.pathname));
    };
    addEventListener("popstate", restore);
    return () => removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (!["home", "favorites", "zone"].includes(route.type)) return;
    const search = catalogUrl(filters, modalKey).slice(1);
    history.replaceState(
      history.state,
      "",
      location.pathname + search + location.hash,
    );
  }, [filters, modalKey, route.type]);
  useEffect(() => {
    if (!wanted || route.type === "admin") return;
    if (
      initialData?.property &&
      (propertyKey(initialData.property) === wanted ||
        initialData.property.id === wanted)
    )
      return;
    const controller = new AbortController();
    setDetailError("");
    request(`/api/properties/${encodeURIComponent(wanted)}`, {
      signal: controller.signal,
    })
      .then((property) => {
        if (!controller.signal.aborted) setDetail(property);
      })
      .catch((e) => {
        if (!controller.signal.aborted) setDetailError(e.message);
      });
    return () => controller.abort();
  }, [wanted, route.type, initialData]);
  useEffect(() => {
    setFavorites(readFavorites());
    setStatistics(statisticsAllowed());
    observeVitals();
  }, []);
  useEffect(() => {
    if (!selected || viewed.current === wanted) return;
    viewed.current = wanted;
    track("property_view", propertyKey(selected));
  }, [selected, wanted]);
  useEffect(() => {
    if (route.type === "property" && selected)
      document.title = `${selected.title} | GMP`;
  }, [selected, route.type]);
  function change(key, value) {
    if (
      ["minPrice", "maxPrice", "minArea"].includes(key) &&
      value &&
      !/^\d{1,11}(\.\d{0,2})?$/.test(value)
    )
      return;
    setFilters((current) => ({ ...current, [key]: value }));
    if (key === "query") setDraftQuery(value);
    track("filter_change");
  }
  function reset() {
    setFilters({ ...defaults });
    setDraftQuery("");
  }
  function openProperty(p) {
    const key = propertyKey(p);
    history.pushState({ gmpProperty: true }, "", catalogUrl(filters, key));
    setModalKey(key);
    if (p.description) setDetail(p);
  }
  function closeProperty() {
    setModalKey("");
    setDetailError("");
    history.replaceState(
      {},
      "",
      location.pathname + catalogUrl(filters).slice(1) + location.hash,
    );
  }
  function toggleFavorite(key) {
    const next = favorites.includes(key)
      ? favorites.filter((id) => id !== key)
      : [...favorites, key].slice(0, 100);
    if (!writeFavorites(next))
      setFavoriteNotice(
        "Tu navegador no pudo guardar la lista. Los favoritos se conservarán mientras esta página esté abierta.",
      );
    setFavorites(next);
  }
  const locations = [...new Set(items.map(locality))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "es"));
  const zone =
    route.type === "zone"
      ? locations.find((value) => slug(value) === route.slug)
      : null;
  const baseItems =
    route.type === "favorites"
      ? items.filter((p) => favorites.includes(propertyKey(p)))
      : route.type === "zone"
        ? items.filter((p) => locality(p) === zone)
        : items;
  const validation = filterError(filters);
  const visible = validation ? [] : filterProperties(baseItems, filters);
  const noPage =
    route.type === "notfound" ||
    (route.type === "zone" && !loading && !error && !zone);
  const origin = initial.origin;
  if (route.type === "admin")
    return (
      <Suspense
        fallback={
          <main className="state" role="status">
            Abriendo administración…
          </main>
        }
      >
        <AdminApp />
      </Suspense>
    );
  const showCatalog =
    ["home", "favorites", "zone"].includes(route.type) && !noPage;
  return (
    <>
      <SiteHeader
        favoriteCount={favorites.length}
        onIntent={(intent, event) => {
          if (
            !intent ||
            route.type !== "home" ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          if (intent === "Terreno") {
            setFilters({ ...defaults, kind: "Terreno" });
            setDraftQuery("");
          } else change("operation", intent);
          document
            .getElementById("propiedades")
            ?.scrollIntoView({ behavior: "smooth" });
        }}
      />
      {route.type === "home" && (
        <section className="hero home-intro" aria-labelledby="intro-title">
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
          <form
            className="search-box"
            onSubmit={(event) => {
              event.preventDefault();
              change("query", draftQuery);
              track("search_submit");
              if (
                filterProperties(items, { ...filters, query: draftQuery })
                  .length === 0
              )
                track("search_empty");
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
                  className={filters.operation === op ? "active" : ""}
                  aria-pressed={filters.operation === op}
                  onClick={() => change("operation", op)}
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
                  value={filters.kind}
                  onChange={(e) => change("kind", e.target.value)}
                >
                  {["Todos", "Apartamento", "Casa", "Terreno", "Local"].map(
                    (value) => (
                      <option key={value} value={value}>
                        {value === "Todos" ? "Todos los tipos" : value}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <button className="primary" type="submit">
                <Search size={18} /> Buscar propiedades
              </button>
            </div>
            <small className="search-reference-help">
              También podés buscar por referencia comercial.
            </small>
          </form>
        </section>
      )}
      {showCatalog && (
        <main
          id="contenido"
          className={`public-main ${route.type === "home" ? "home-catalog" : "public-page"}`}
          tabIndex={-1}
        >
          <div id="propiedades" className="section-head">
            <div>
              <p className="eyebrow">
                {route.type === "favorites"
                  ? "Tu selección"
                  : "Nuestro catálogo"}
              </p>
              {route.type === "home" ? (
                <h2>
                  {filters.kind === "Terreno"
                    ? "Tierras con futuro."
                    : "Encontrá tu próximo lugar."}
                </h2>
              ) : (
                <h1>
                  {route.type === "favorites"
                    ? "Tus propiedades favoritas"
                    : `Propiedades en ${zone || "la zona"}`}
                </h1>
              )}
            </div>
            <p>
              {route.type === "favorites"
                ? "Guardadas en este navegador, sin crear una cuenta."
                : "Cada búsqueda es distinta. La tuya empieza por acá."}
            </p>
          </div>
          {route.type === "zone" && (
            <div className="zone-intro">
              <p>
                Explorá el catálogo publicado de GMP en {zone}. Consultá los
                datos de cada inmueble y combiná operación, tipo y presupuesto
                para encontrar opciones que se ajusten a tu búsqueda.
              </p>
              <p>
                La disponibilidad se confirma con el equipo. Si querés vender o
                alquilar un inmueble en esta localidad,{" "}
                <a href="/propietarios">contanos sobre tu propiedad</a>.
              </p>
            </div>
          )}
          <CatalogFilters
            filters={filters}
            locations={locations}
            onChange={change}
            onReset={reset}
          />
          {loading && (
            <p className="state" role="status">
              Cargando propiedades…
            </p>
          )}
          {error && (
            <div className="state" role="alert">
              <p>{error}</p>
              <button onClick={() => setCatalogRequest((n) => n + 1)}>
                Reintentar
              </button>
            </div>
          )}
          {!loading && !error && !validation && (
            <>
              <p className="result-count" aria-live="polite">
                {visible.length}{" "}
                {visible.length === 1 ? "propiedad" : "propiedades"} para
                descubrir
              </p>
              {favoriteNotice && <p role="status">{favoriteNotice}</p>}
              <div className="grid">
                {visible.map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    favorite={favorites.includes(propertyKey(p))}
                    onQuickView={openProperty}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </div>
              {visible.length === 0 && (
                <div className="empty-state">
                  <h3>
                    {route.type === "favorites" && favorites.length === 0
                      ? "Todavía no guardaste propiedades."
                      : "No encontramos propiedades con esos filtros."}
                  </h3>
                  <p>
                    {route.type === "favorites"
                      ? "Usá el corazón de una tarjeta o ficha para volver a encontrarla acá. Si un inmueble deja de publicarse, no se muestra en esta lista."
                      : "Probá otra ubicación o ampliá tu presupuesto."}
                  </p>
                  {route.type === "favorites" ? (
                    <a className="primary" href="/#propiedades">
                      Explorar propiedades
                    </a>
                  ) : (
                    <button onClick={reset}>Ver todas las propiedades</button>
                  )}
                </div>
              )}
            </>
          )}
          {route.type === "home" && locations.length > 0 && (
            <section className="zone-links" aria-labelledby="zone-title">
              <h2 id="zone-title">Explorá por ubicación</h2>
              <div>
                {locations.map((city) => (
                  <a key={city} href={`/zonas/${slug(city)}`}>
                    {city}
                    <span>
                      {items.filter((p) => locality(p) === city).length}{" "}
                      propiedades
                    </span>
                    <ArrowUpRight size={20} />
                  </a>
                ))}
              </div>
            </section>
          )}
        </main>
      )}
      {route.type === "home" && <HomeSections config={config} />}
      {route.type === "owners" && <OwnerPage config={config} />}
      {route.type === "privacy" && <PrivacyPage config={config} />}
      {route.type === "property" && (
        <main
          id="contenido"
          className="public-page property-page"
          tabIndex={-1}
        >
          <nav className="breadcrumbs" aria-label="Ruta de navegación">
            <a href="/">Inicio</a>
            <a href={`${catalogUrl(filters)}#propiedades`}>Propiedades</a>
            <span>{selected?.title || "Ficha de propiedad"}</span>
          </nav>
          {selected ? (
            <PropertyDetail
              property={selected}
              origin={origin}
              config={config}
              favorite={favorites.includes(propertyKey(selected))}
              onToggleFavorite={toggleFavorite}
              fullPage
            />
          ) : detailError || error ? (
            <div className="state" role="alert">
              <h1>Esta propiedad no está disponible.</h1>
              <p>{detailError || error}</p>
              <a href="/#propiedades">Volver al catálogo</a>
            </div>
          ) : (
            <p role="status">Cargando la ficha…</p>
          )}
        </main>
      )}
      {noPage && (
        <main id="contenido" className="public-page" tabIndex={-1}>
          <h1>No encontramos esta página.</h1>
          <p>Podés volver a explorar el catálogo publicado de GMP.</p>
          <a className="primary" href="/#propiedades">
            Ver propiedades
          </a>
        </main>
      )}
      <SiteFooter onPrivacy={() => setPrivacyOpen(true)} />
      {!wanted && (
        <aside aria-label="Contacto rápido">
          <a
            className="whatsapp-float"
            href={whatsapp()}
            target="_blank"
            rel="noreferrer"
            aria-label="Consultar por WhatsApp"
            onClick={() => track("whatsapp_click")}
          >
            <MessageCircle size={25} />
          </a>
        </aside>
      )}
      {modalKey && route.type !== "property" && (
        <Modal
          label={selected?.title || "Ficha de propiedad"}
          onClose={closeProperty}
        >
          {selected ? (
            <PropertyDetail
              property={selected}
              origin={origin}
              config={config}
              favorite={favorites.includes(propertyKey(selected))}
              onToggleFavorite={toggleFavorite}
            />
          ) : detailError ? (
            <div className="state" role="alert">
              <p>{detailError}</p>
              <button onClick={closeProperty}>Volver al catálogo</button>
            </div>
          ) : (
            <p className="state" role="status">
              Cargando la ficha…
            </p>
          )}
        </Modal>
      )}
      {privacyOpen && (
        <Modal
          label="Preferencias de estadísticas"
          onClose={() => setPrivacyOpen(false)}
        >
          <div className="detail-body privacy-preferences">
            <h2>Preferencias de estadísticas</h2>
            <p>
              Podés ayudarnos a mejorar el sitio compartiendo acciones de uso y
              mediciones de velocidad, sin datos de contacto ni cookies
              publicitarias.
            </p>
            <label className="consent">
              <input
                type="checkbox"
                checked={statistics}
                onChange={(e) => {
                  setStatisticsAllowed(e.target.checked);
                  setStatistics(statisticsAllowed());
                }}
              />
              <span>Compartir estadísticas de uso y rendimiento</span>
            </label>
            <p>
              Si el navegador indica «No rastrear», la medición permanece
              desactivada.
            </p>
            <a href="/privacidad">Ver detalles de privacidad</a>
            <button className="primary" onClick={() => setPrivacyOpen(false)}>
              Guardar preferencia
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
