import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { MapPin, MessageCircle, Search } from "lucide-react";
import "./style.css";
import "./fonts.css";
import "./commerce.css";
import "./theme.css";
import { request } from "./api.js";
import { catalogUrl, defaults, readCatalogUrl } from "./catalog-url.js";
import {
  filterError,
  filterProperties,
  locality,
  ownerMessage,
  propertyKey,
  readRoute,
  slug,
  whatsapp,
} from "./property-utils.js";
import { SiteFooter, SiteHeader } from "./SiteLayout.jsx";
import { HomeIntro, HomeSections } from "./ContentPages.jsx";
import CatalogFilters, { SelectField } from "./CatalogFilters.jsx";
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
  const [catalogRequest, setCatalogRequest] = useState(0);
  const activeLoad = useRef();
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
      const [catalog] = await Promise.all([
        request("/api/catalog", { signal: controller.signal }),
        request("/api/site-config", { signal: controller.signal })
          .then((settings) => {
            if (!controller.signal.aborted) setConfig(settings);
          })
          .catch(() => {}),
      ]);
      if (controller.signal.aborted) return;
      if (!Array.isArray(catalog))
        throw new Error("No pudimos leer el catálogo. Intentá nuevamente.");
      setItems(catalog);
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
    if (!["home", "zone"].includes(route.type)) return;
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
  const locations = [...new Set(items.map(locality))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "es"));
  const zone =
    route.type === "zone"
      ? locations.find((value) => slug(value) === route.slug)
      : null;
  const baseItems =
    route.type === "zone" ? items.filter((p) => locality(p) === zone) : items;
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
  const showCatalog = ["home", "zone"].includes(route.type) && !noPage;
  return (
    <>
      <SiteHeader
        hidePhone={route.type === "property"}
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
          change("operation", intent);
          document
            .getElementById("propiedades")
            ?.scrollIntoView({ behavior: "smooth" });
        }}
      />
      {showCatalog && (
        <main
          id="contenido"
          className={route.type === "home" ? "home-page" : "public-page"}
          tabIndex={-1}
        >
          {route.type === "home" && <HomeIntro />}
          <section
            className={
              route.type === "home" ? "page-frame home-catalog" : undefined
            }
            aria-labelledby="catalog-title"
          >
            <div id="propiedades" className="section-head">
              {route.type === "home" ? (
                <h2 className="home-heading" id="catalog-title">
                  Propiedades disponibles
                </h2>
              ) : (
                <div>
                  <p className="eyebrow">Nuestro catálogo</p>
                  <h1 id="catalog-title">{`Propiedades en ${zone || "la zona"}`}</h1>
                </div>
              )}
            </div>
            {route.type === "zone" && (
              <div className="zone-intro">
                <p>
                  Explorá el catálogo publicado de GMP en {zone}. Consultá los
                  datos de cada inmueble y combiná operación, tipo y presupuesto
                  para encontrar opciones que se ajusten a tu búsqueda.
                </p>
                <p>
                  La disponibilidad se confirma con el equipo. Si querés vender
                  o alquilar un inmueble en esta localidad,{" "}
                  <a
                    href={whatsapp(ownerMessage)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    escribinos por WhatsApp
                  </a>
                  .
                </p>
              </div>
            )}
            <form
              className="catalog-search"
              role="search"
              aria-label="Buscar propiedades"
              onSubmit={(event) => {
                event.preventDefault();
                change("query", draftQuery);
                document
                  .getElementById("propiedades")
                  ?.scrollIntoView({ behavior: "smooth" });
              }}
            >
              <div className="pills" role="group" aria-label="Operación">
                {[
                  ["Todas", "Todas"],
                  ["Venta", "En venta"],
                  ["Alquiler", "En alquiler"],
                ].map(([operation, label]) => (
                  <button
                    key={operation}
                    type="button"
                    className={
                      filters.operation === operation ? "selected" : ""
                    }
                    aria-pressed={filters.operation === operation}
                    onClick={() => change("operation", operation)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="search-fields">
                <SelectField
                  label="Tipo de propiedad"
                  value={filters.kind}
                  onChange={(value) => change("kind", value)}
                  active={filters.kind !== defaults.kind}
                  options={[
                    "Todos",
                    "Apartamento",
                    "Casa",
                    "Terreno",
                    "Local",
                  ].map((value) => [
                    value,
                    value === "Todos" ? "Todos los tipos" : value,
                  ])}
                />
                <label>
                  <span>Palabra clave o referencia</span>
                  <div className="input-icon">
                    <MapPin size={19} />
                    <input
                      placeholder="Zona o referencia"
                      maxLength={160}
                      value={draftQuery}
                      onChange={(e) => setDraftQuery(e.target.value)}
                    />
                  </div>
                </label>
                <button className="primary" type="submit">
                  <Search size={18} /> Buscar propiedades
                </button>
              </div>
            </form>
            <CatalogFilters
              filters={filters}
              locations={locations}
              onChange={change}
              onReset={reset}
              compact={route.type === "home"}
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
                  {visible.length === 1 ? "propiedad" : "propiedades"}
                </p>
                <div className="grid">
                  {visible.map((p) => (
                    <PropertyCard
                      key={p.id}
                      property={p}
                      onQuickView={openProperty}
                    />
                  ))}
                </div>
                {visible.length === 0 && (
                  <div className="empty-state">
                    <h3>No encontramos propiedades con esos filtros.</h3>
                    <p>Probá otra ubicación o ampliá tu presupuesto.</p>
                  </div>
                )}
              </>
            )}
          </section>
          {route.type === "home" && <HomeSections config={config} />}
        </main>
      )}
      {route.type === "property" && (
        <main
          id="contenido"
          className="public-page property-page"
          tabIndex={-1}
        >
          {selected ? (
            <PropertyDetail
              property={selected}
              origin={origin}
              config={config}
              fullPage
              backHref={`${catalogUrl(filters)}#propiedades`}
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
      <SiteFooter showInstagram={route.type === "home"} />
      {!wanted && route.type !== "property" && (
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
    </>
  );
}
