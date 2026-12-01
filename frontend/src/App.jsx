import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { MessageCircle, Search } from "lucide-react";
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
import CatalogFilters, {
  LocationField,
  PropertyKindField,
} from "./CatalogFilters.jsx";
import PropertyCard from "./PropertyCard.jsx";
import PropertyDetail from "./PropertyDetail.jsx";
import Modal from "./Modal.jsx";

const AdminApp = lazy(() => import("./AdminApp.jsx"));
const searchLabel = "Barrio, localidad o referencia";
const catalogPageSize = 6;

function CatalogResults({ properties, origin, onQuickView, compactOnMobile }) {
  const [extra, setExtra] = useState(0);
  const [mobile, setMobile] = useState(false);
  const grid = useRef(null);
  const nextFocus = useRef(null);
  const limit = (mobile && compactOnMobile ? 3 : catalogPageSize) + extra;

  useEffect(() => {
    if (!globalThis.matchMedia) return;
    const media = globalThis.matchMedia("(max-width: 600px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener?.("change", update);
    return () => media.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (nextFocus.current === null) return;
    grid.current?.children[nextFocus.current]
      ?.querySelector(".card-image")
      ?.focus({ preventScroll: true });
    nextFocus.current = null;
  }, [limit]);

  if (properties.length === 0)
    return (
      <div className="empty-state">
        <h3>No encontramos propiedades con esos filtros.</h3>
        <p>Probá otra ubicación o ampliá tu presupuesto.</p>
      </div>
    );

  return (
    <>
      <div className="grid" ref={grid}>
        {properties.slice(0, limit).map((property) => (
          <PropertyCard
            key={property.id}
            property={property}
            origin={origin}
            onQuickView={onQuickView}
          />
        ))}
      </div>
      {limit < properties.length && (
        <div className="catalog-more">
          <button
            className="secondary"
            type="button"
            onClick={() => {
              nextFocus.current = limit;
              setExtra((current) => current + catalogPageSize);
            }}
          >
            Ver más
          </button>
        </div>
      )}
    </>
  );
}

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
  const [searchVisible, setSearchVisible] = useState(false);
  const catalogControls = useRef(null);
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
    if (
      initial.pathname === "/" &&
      ["#propiedades", "#propietarios"].includes(initial.hash)
    )
      document.getElementById(initial.hash.slice(1))?.scrollIntoView();
  }, [initial]);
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
  const publishedItems = items.filter(
    (property) =>
      property.published &&
      !["Vendida", "Alquilada"].includes(property.availability),
  );
  const localities = [...new Set(publishedItems.map(locality))].filter(Boolean);
  const zone =
    route.type === "zone"
      ? localities.find((value) => slug(value) === route.slug)
      : null;
  const baseItems =
    route.type === "zone"
      ? publishedItems.filter((p) => locality(p) === zone)
      : publishedItems;
  const locations = [
    ...new Set(
      baseItems.flatMap((property) => [
        locality(property),
        property.neighborhood,
      ]),
    ),
  ]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "es"));
  const availableKinds = [
    ...new Set(baseItems.map((property) => property.kind)),
  ];
  const validation = filterError(filters);
  const visible = validation ? [] : filterProperties(baseItems, filters);
  const noPage =
    route.type === "notfound" ||
    (route.type === "zone" && !loading && !error && !zone);
  const origin = initial.origin;
  const showCatalog = ["home", "zone"].includes(route.type) && !noPage;
  useEffect(() => {
    if (!showCatalog || !globalThis.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => setSearchVisible(entry.isIntersecting),
      { rootMargin: "16px" },
    );
    observer.observe(catalogControls.current);
    return () => observer.disconnect();
  }, [showCatalog, route.type]);
  const catalogSearch = (
    <form
      className="catalog-search"
      role="search"
      aria-label="Buscar propiedades"
      onSubmit={(event) => {
        event.preventDefault();
        change("query", draftQuery);
        document.getElementById("propiedades")?.scrollIntoView();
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
            className={filters.operation === operation ? "selected" : ""}
            aria-pressed={filters.operation === operation}
            onClick={() => change("operation", operation)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="search-fields">
        <div className="search-kind">
          <PropertyKindField
            availableKinds={availableKinds}
            value={filters.kind}
            onChange={(value) => change("kind", value)}
          />
        </div>
        <LocationField
          value={filters.neighborhood}
          onChange={(value) => change("neighborhood", value)}
          locations={locations}
        />
        <div className="catalog-query">
          <label className="sr-only" htmlFor="catalog-query">
            {searchLabel}
          </label>
          <div className="catalog-query-control">
            <input
              id="catalog-query"
              placeholder="Buscar por palabra o referencia"
              maxLength={160}
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
            />
            <button type="submit" aria-label="Buscar propiedades">
              <Search size={19} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </form>
  );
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
  return (
    <>
      <SiteHeader
        isHome={route.type === "home"}
        hidePhone={route.type === "property"}
      />
      {showCatalog && (
        <main
          id="contenido"
          className={route.type === "home" ? "home-page" : "public-page"}
          tabIndex={-1}
        >
          {route.type === "home" && <HomeIntro>{catalogSearch}</HomeIntro>}
          <section
            className={
              route.type === "home" ? "page-frame home-catalog" : undefined
            }
            aria-labelledby="catalog-title"
          >
            {route.type === "zone" && (
              <div id="propiedades" className="section-head">
                <div>
                  <p className="eyebrow">Nuestro catálogo</p>
                  <h1 id="catalog-title">{`Propiedades en ${zone || "la zona"}`}</h1>
                </div>
              </div>
            )}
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
            <div
              ref={catalogControls}
              className="catalog-controls"
              id={route.type === "home" ? "propiedades" : undefined}
            >
              {route.type !== "home" && catalogSearch}
              <CatalogFilters
                filters={filters}
                heading={
                  route.type === "home" ? "Propiedades disponibles" : undefined
                }
                onChange={change}
                onReset={reset}
                resultCount={
                  loading || error || validation ? null : visible.length
                }
              />
            </div>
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
              <CatalogResults
                key={`${zone ?? ""}:${catalogUrl(filters)}`}
                properties={visible}
                compactOnMobile={
                  route.type === "home" &&
                  Object.keys(defaults).every(
                    (key) => key === "sort" || filters[key] === defaults[key],
                  )
                }
                origin={origin}
                onQuickView={openProperty}
              />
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
      {!wanted &&
        route.type !== "property" &&
        !(showCatalog && searchVisible) && (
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
