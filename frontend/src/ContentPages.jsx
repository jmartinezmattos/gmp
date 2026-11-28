import React from "react";
import {
  ArrowUpRight,
  Handshake,
  Home,
  KeyRound,
  MessageCircle,
} from "lucide-react";
import { ContactDetails } from "./SiteLayout.jsx";
import LeadForm from "./LeadForm.jsx";
import instagram from "./data/instagram.json";
import { whatsapp } from "./property-utils.js";

export function OwnerPage({ config }) {
  return (
    <main id="contenido" className="owners-page public-page" tabIndex={-1}>
      <div className="page-intro">
        <p className="eyebrow">Propietarios</p>
        <h1>Tu propiedad, con atención personal.</h1>
        <p>
          Si estás pensando en vender o alquilar en La Paz, Canelones o
          Montevideo, conversemos. Te ayudamos a ordenar la información y a
          definir el próximo paso.
        </p>
        <a className="primary" href="#consulta-propietarios">
          Contanos sobre tu propiedad <ArrowUpRight size={18} />
        </a>
      </div>
      <section className="owner-process" aria-labelledby="owner-process-title">
        <div>
          <h2 id="owner-process-title">Cómo empezamos</h2>
          <p>Un proceso claro, desde la primera conversación.</p>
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

export function HomeSections({ config }) {
  return (
    <>
      <section
        className="owner-section"
        id="propietarios"
        aria-labelledby="owner-title"
      >
        <div className="owner-copy">
          <p className="section-kicker">Tu propiedad, nuestro compromiso</p>
          <h2 id="owner-title">¿Pensando en vender o alquilar?</h2>
          <p>
            Contanos sobre tu inmueble y lo que querés lograr. Te acompañamos
            para definir el próximo paso con información clara y atención
            directa.
          </p>
          <a className="primary" href="/propietarios">
            Conocé cómo podemos ayudarte <ArrowUpRight size={18} />
          </a>
        </div>
        <img
          src={instagram.assets.interior.image}
          alt="Interior fotografiado por GMP"
          loading="lazy"
          width="800"
          height="600"
        />
      </section>
      <section className="about" id="nosotros" aria-labelledby="about-title">
        <div>
          <p className="section-kicker">Gonzalo Martínez Propiedades</p>
          <h2 id="about-title">
            Conocemos la zona.
            <br />
            Nos importa tu historia.
          </h2>
          <p>
            Desde La Paz y Montevideo, te acompañamos en la compra, venta o
            alquiler de tu propiedad. Con un trato directo y el tiempo que cada
            decisión necesita.
          </p>
          <a className="text-link" href="#contacto">
            Conversemos sobre lo que buscás
          </a>
        </div>
        <div className="service-list">
          <div>
            <Home />
            <span>
              <h3>Compra y venta</h3>
              <p>
                Consultá por los inmuebles del catálogo y las condiciones de
                cada operación.
              </p>
            </span>
          </div>
          <div>
            <KeyRound />
            <span>
              <h3>Alquileres</h3>
              <p>
                Conversamos sobre disponibilidad, requisitos y coordinación de
                visitas.
              </p>
            </span>
          </div>
          <div>
            <Handshake />
            <span>
              <h3>Atención a propietarios</h3>
              <p>
                Te acompañamos para presentar tu inmueble y atender a sus
                interesados.
              </p>
            </span>
          </div>
        </div>
      </section>
      <section
        className="contact-section"
        id="contacto"
        aria-labelledby="contact-title"
      >
        <div>
          <h2 id="contact-title">Contacto</h2>
          <ContactDetails showInstagram={false} />
        </div>
        <div className="contact-query-card">
          <LeadForm config={config} />
        </div>
      </section>
    </>
  );
}
