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
import InstagramSection from "./InstagramSection.jsx";
import instagram from "./data/instagram.json";
import { whatsapp } from "./property-utils.js";
import { track } from "./analytics.js";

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
            onClick={() => track("whatsapp_click")}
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
      <InstagramSection />
      <section
        className="contact-section"
        id="contacto"
        aria-labelledby="contact-title"
      >
        <div>
          <p className="section-kicker">Estamos cerca</p>
          <h2 id="contact-title">Hablemos de tu próximo paso.</h2>
          <p>Contanos qué estás buscando. Te ayudamos a encontrarlo.</p>
          <ContactDetails />
        </div>
        <LeadForm config={config} />
      </section>
    </>
  );
}

export function PrivacyPage({ config }) {
  return (
    <main id="contenido" className="public-page privacy-page" tabIndex={-1}>
      <h1>Privacidad y tus consultas</h1>
      <p>
        Gonzalo Martínez Propiedades utiliza los datos que compartís para
        responder tu consulta y dar seguimiento a una posible operación o
        visita.
      </p>
      <h2>Qué datos pedimos</h2>
      <p>
        Nombre y el medio de contacto que elijas: teléfono o email. El
        comentario y la franja de visita son opcionales. No envíes documentos ni
        información sensible.
      </p>
      <h2>Conservación y acceso</h2>
      <p>
        Las consultas recibidas desde este sitio están disponibles únicamente
        para la administración de GMP. Su plazo de conservación configurado es
        de {config?.retentionDays || 90} días. Podés solicitar acceso,
        corrección o eliminación escribiendo a{" "}
        <a href="mailto:info@gonzalomartinez.com.uy">
          info@gonzalomartinez.com.uy
        </a>{" "}
        o llamando al <a href="tel:+59894163486">094 163 486</a>.
      </p>
      <h2>Favoritos en tu dispositivo</h2>
      <p>
        Los favoritos guardan referencias de propiedades en este navegador. No
        crean una cuenta ni se sincronizan con otros dispositivos. Podés
        quitarlos desde la lista de favoritos o borrar el almacenamiento del
        navegador.
      </p>
      <h2>Estadísticas opcionales</h2>
      <p>
        Solo si las activás, registramos acciones de uso y mediciones de carga,
        estabilidad e interacción, sin nombre, contacto, comentarios ni
        identificadores de usuario. No utilizamos cookies publicitarias ni
        proveedores externos de analítica. Podés cambiar tu preferencia al pie
        del sitio; respetamos la señal de no rastreo del navegador.
      </p>
      <p>
        Para limitar abusos, el servidor utiliza contadores temporales con
        direcciones de red transformadas mediante una clave privada. No los
        usamos para publicidad ni para reconocer visitantes entre sesiones.
      </p>
      <h2>Servicios externos</h2>
      <p>
        Al abrir WhatsApp, un mapa, vídeo o recorrido externo, pasás a ese
        servicio. Los vídeos y mapas externos no se cargan automáticamente en la
        ficha.
      </p>
      <p>Última actualización: noviembre de 2026.</p>
    </main>
  );
}
