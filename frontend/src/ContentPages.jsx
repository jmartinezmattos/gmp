import React, { useEffect, useRef } from "react";
import {
  ClipboardList,
  Handshake,
  Home,
  KeyRound,
  MessageCircle,
  Ruler,
} from "lucide-react";
import { ContactDetails } from "./SiteLayout.jsx";
import LeadForm from "./LeadForm.jsx";
import { ownerMessage, whatsapp } from "./property-utils.js";

const services = [
  {
    title: "Ventas",
    description:
      "Te acompañamos en la compraventa de tu propiedad, desde la búsqueda o publicación hasta la coordinación de visitas y los pasos de la operación.",
    Icon: Home,
  },
  {
    title: "Alquileres",
    description:
      "Te ayudamos a encontrar un lugar para alquilar o a ofrecer tu propiedad, con atención a tus necesidades y coordinación de visitas.",
    Icon: KeyRound,
  },
  {
    title: "Tasaciones",
    description:
      "Evaluamos las características y ubicación de tu inmueble para orientarte sobre su valor en el mercado de venta o alquiler.",
    Icon: Ruler,
  },
  {
    title: "Administración",
    description:
      "Nos ocupamos de la gestión y el seguimiento de tu alquiler, acompañándote en las consultas que puedan surgir durante el arrendamiento.",
    Icon: ClipboardList,
  },
  {
    title: "Asesoramiento",
    description:
      "Escuchamos tus planes y te orientamos para que puedas tomar decisiones informadas al comprar, vender o alquilar una propiedad.",
    Icon: Handshake,
  },
  {
    title: "Encontramos tu lugar",
    description:
      "Nos contás qué estás buscando y exploramos el mercado para acercarte opciones que se ajusten a tus necesidades y proyectos.",
    Icon: Home,
  },
];

export function HomeIntro({ children }) {
  return (
    <section className="hero" aria-labelledby="intro-title">
      <img
        className="hero-photo"
        src="/images/rambla-1280.webp"
        srcSet="/images/rambla-768.webp 768w, /images/rambla-1280.webp 1280w, /images/rambla-1672.webp 1672w"
        sizes="100vw"
        width="1672"
        height="941"
        alt="Vista de la rambla de Montevideo al atardecer"
        fetchPriority="high"
      />
      <div className="page-frame hero-frame">
        <div className="hero-content">
          <h1 id="intro-title">
            <span className="hero-title-main">
              Más de 30 años de experiencia
            </span>{" "}
            <span className="hero-title-subtitle">
              en el sector inmobiliario
            </span>
          </h1>
        </div>
        <div className="hero-search">{children}</div>
      </div>
    </section>
  );
}

export function HomeSections({ config }) {
  const servicesRef = useRef(null);
  const ownerRef = useRef(null);

  useEffect(() => {
    if (window.location.hash === "#propietarios") {
      requestAnimationFrame(() =>
        ownerRef.current?.scrollIntoView({ block: "center" }),
      );
    }
  }, []);

  useEffect(() => {
    if (
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const cards = servicesRef.current?.querySelectorAll("li") ?? [];
    const elements = [...cards, ownerRef.current].filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const revealAt = entry.target === ownerRef.current ? 0.4 : 0.25;
          if (entry.isIntersecting && entry.intersectionRatio >= revealAt) {
            entry.target.dataset.revealed = "true";
          } else if (entry.boundingClientRect.top >= window.innerHeight) {
            entry.target.dataset.revealed = "false";
          }
        });
      },
      { threshold: [0, 0.25, 0.4] },
    );
    elements.forEach((element) => {
      element.dataset.revealed = "false";
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div className="owner-band">
        <section
          className="page-frame owner-section"
          ref={ownerRef}
          id="propietarios"
          aria-labelledby="owner-title"
        >
          <div className="owner-copy">
            <h2 className="home-heading" id="owner-title">
              ¿Pensando en vender o alquilar tu propiedad?
            </h2>
            <p>
              Contanos sobre tu propiedad. Te orientamos sobre cómo prepararla
              para la venta o el alquiler.
            </p>
            <a
              className="primary"
              href={whatsapp(ownerMessage)}
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={18} aria-hidden="true" /> Consultar por
              WhatsApp
            </a>
          </div>
          <div className="owner-photo">
            <img
              src="/images/casa-rioplatense.webp"
              alt=""
              loading="lazy"
              decoding="async"
              width="1672"
              height="941"
            />
          </div>
        </section>
      </div>
      <section
        className="services"
        id="servicios"
        aria-labelledby="services-title"
      >
        <div className="page-frame">
          <h2 className="home-heading" id="services-title">
            Nuestros servicios
          </h2>
          <ul className="service-list" ref={servicesRef}>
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
        </div>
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
