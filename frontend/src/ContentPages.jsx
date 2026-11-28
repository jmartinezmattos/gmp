import React from "react";
import {
  ArrowDown,
  ArrowRight,
  ClipboardList,
  Handshake,
  Home,
  KeyRound,
  MessageCircle,
  Ruler,
} from "lucide-react";
import { ContactDetails } from "./SiteLayout.jsx";
import LeadForm from "./LeadForm.jsx";
import instagram from "./data/instagram.json";
import { whatsapp } from "./property-utils.js";

export function OwnerPage({ config }) {
  return (
    <main id="contenido" className="owners-page public-page" tabIndex={-1}>
      <div className="page-intro">
        <h1>Vendé o alquilá tu propiedad</h1>
        <p>
          Si tenés un inmueble en La Paz, Canelones o Montevideo, contanos sobre
          la propiedad y qué operación querés realizar.
        </p>
        <a className="primary" href="#consulta-propietarios">
          Contanos sobre tu propiedad <ArrowDown size={18} aria-hidden="true" />
        </a>
      </div>
      <section className="owner-process" aria-labelledby="owner-process-title">
        <div>
          <h2 id="owner-process-title">Cómo empezamos</h2>
        </div>
        <ol>
          <li>
            <h3>Conversamos sobre tu objetivo</h3>
            <p>Contanos qué inmueble tenés y si querés vender o alquilar.</p>
          </li>
          <li>
            <h3>Revisamos la información</h3>
            <p>
              Coordinamos qué datos y documentación hacen falta para presentar
              la propiedad.
            </p>
          </li>
          <li>
            <h3>Definimos los próximos pasos</h3>
            <p>
              Conversamos sobre las condiciones de publicación y la atención de
              las consultas.
            </p>
          </li>
        </ol>
      </section>
      <section className="owner-request" id="consulta-propietarios">
        <LeadForm intent="owner" config={config} />
        <aside>
          <h2>Preferís hablar directamente</h2>
          <p>Podés empezar por WhatsApp, sin completar un formulario.</p>
          <a
            className="secondary"
            href={whatsapp(
              "Hola, tengo una propiedad para vender o alquilar y quisiera asesoramiento.",
            )}
            target="_blank"
            rel="noreferrer"
          >
            <MessageCircle size={18} /> Quiero vender o alquilar
          </a>
          <p>
            No necesitás enviar cédula, títulos ni documentos en esta primera
            consulta.
          </p>
          <ContactDetails />
        </aside>
      </section>
    </main>
  );
}

const services = [
  {
    title: "Ventas",
    description: "Gestión de compraventas de inmuebles.",
    Icon: Home,
  },
  {
    title: "Alquileres",
    description: "Publicación de inmuebles y coordinación de visitas.",
    Icon: KeyRound,
  },
  {
    title: "Tasaciones",
    description: "Estimación del valor de mercado de un inmueble.",
    Icon: Ruler,
  },
  {
    title: "Administración",
    description: "Gestión y seguimiento de alquileres.",
    Icon: ClipboardList,
  },
  {
    title: "Asesoramiento",
    description: "Orientación para comprar, vender o alquilar.",
    Icon: Handshake,
  },
];

export function HomeIntro() {
  return (
    <section className="hero" aria-labelledby="intro-title">
      <div className="page-frame hero-frame">
        <div className="hero-content">
          <h1 id="intro-title">Más de 30 años de experiencia</h1>
          <p>
            Venta y alquiler de casas, apartamentos y terrenos en La Paz,
            Canelones y Montevideo.
          </p>
          <a className="hero-link" href="#propiedades">
            Ver propiedades <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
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
    </section>
  );
}

export function HomeSections({ config }) {
  return (
    <>
      <section
        className="page-frame owner-section"
        id="propietarios"
        aria-labelledby="owner-title"
      >
        <div className="owner-copy">
          <h2 className="home-heading" id="owner-title">
            ¿Pensando en vender o alquilar?
          </h2>
          <p>
            Contanos sobre tu propiedad. Te orientamos sobre cómo prepararla
            para la venta o el alquiler.
          </p>
          <a className="primary" href="/propietarios">
            Consultar por mi propiedad{" "}
            <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <div className="owner-photo">
          <img
            src={instagram.assets.interior.image}
            alt=""
            loading="lazy"
            decoding="async"
            width="800"
            height="600"
          />
        </div>
      </section>
      <section
        className="page-frame services"
        id="nosotros"
        aria-labelledby="services-title"
      >
        <h2 className="home-heading" id="services-title">
          Nuestros servicios
        </h2>
        <ul className="service-list">
          {services.map((service) => (
            <li key={service.title}>
              <service.Icon size={22} strokeWidth={1.5} aria-hidden="true" />
              <div>
                <h3>{service.title}</h3>
                <p>{service.description}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section
        className="contact-section"
        id="contacto"
        aria-labelledby="contact-title"
      >
        <div className="page-frame contact-grid">
          <div>
            <h2 className="home-heading" id="contact-title">
              Contacto
            </h2>
            <ContactDetails showInstagram={false} />
          </div>
          <div className="contact-query-card">
            <LeadForm config={config} showPhoneFallback={false} />
          </div>
        </div>
      </section>
    </>
  );
}
