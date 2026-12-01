import React, { useState } from "react";
import { Instagram, Mail, MapPin, Menu, Phone, X } from "lucide-react";
import InstagramSection from "./InstagramSection.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import instagram from "./data/instagram.json";

export function BrandMark() {
  return (
    <>
      <img src={instagram.assets.profile.image} alt="" width="64" height="64" />
      <span className="brand-name">
        Gonzalo Martínez <span>Propiedades</span>
      </span>
    </>
  );
}

export function SiteHeader({ isHome, hidePhone = false }) {
  const [open, setOpen] = useState(false);
  const closeMenu = () => setOpen(false);
  const homePath = isHome ? "" : "/";
  const goToOwners = (event) => {
    closeMenu();
    if (!isHome) return;
    const target = document.getElementById("propietarios");
    if (!target) return;
    event.preventDefault();
    window.history.pushState(null, "", "#propietarios");
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "center",
    });
  };
  return (
    <>
      <a className="skip-link" href="#contenido">
        Saltar al contenido
      </a>
      <aside
        className="topbar"
        aria-label={hidePhone ? "Ubicación" : "Ubicación y teléfono"}
      >
        <div className="page-frame">
          <span>
            <MapPin size={13} /> Montevideo · Canelones
          </span>
          {!hidePhone && (
            <a href="tel:+59894163486">
              <Phone size={13} /> 094 163 486
            </a>
          )}
          <ThemeToggle />
        </div>
      </aside>
      <header className="page-frame site-header public-header">
        <a
          className="brand header-brand"
          href="/"
          title="Volver al inicio"
          aria-label="Gonzalo Martínez Propiedades, inicio"
        >
          <span className="header-brand-initials" aria-hidden="true">
            GMP
          </span>
          <span className="header-brand-name" aria-hidden="true">
            Gonzalo Martínez Propiedades
          </span>
        </a>
        <button
          className="mobile-menu"
          type="button"
          aria-label="Menú"
          aria-expanded={open}
          aria-controls="public-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
        <nav
          id="public-navigation"
          aria-label="Navegación principal"
          className={open ? "open" : ""}
        >
          <a href={`${homePath}#propiedades`} onClick={closeMenu}>
            Catálogo
          </a>
          <a href={`${homePath}#propietarios`} onClick={goToOwners}>
            Propietarios
          </a>
          <a href={`${homePath}#servicios`} onClick={closeMenu}>
            Servicios
          </a>
          <a className="nav-contact" href="/#contacto" onClick={closeMenu}>
            Contacto
          </a>
        </nav>
      </header>
    </>
  );
}

export function ContactDetails({ showInstagram = true }) {
  return (
    <div className="contact-details">
      <div className="contact-channels">
        <a href="tel:+59894163486">
          <Phone size={18} />
          <span>094 163 486</span>
        </a>
        <a href="mailto:info@gonzalomartinez.com.uy">
          <Mail size={18} />
          <span>info@gonzalomartinez.com.uy</span>
        </a>
      </div>
      {showInstagram && (
        <a href={instagram.profileUrl} target="_blank" rel="noreferrer">
          <Instagram size={18} />
          <span>Instagram</span>
        </a>
      )}
      <div className="contact-locations">
        {[
          [
            "Sede Montevideo",
            "Br. Artigas 1522, Montevideo",
            "Bulevar Artigas 1522, Montevideo, Uruguay",
          ],
          [
            "Sede La Paz",
            "Batlle y Ordóñez 396, La Paz, Canelones",
            "José Batlle y Ordóñez 396, La Paz, Canelones, Uruguay",
          ],
        ].map(([name, address, query]) => (
          <section className="contact-location" key={name}>
            <div className="contact-location-address">
              <MapPin size={18} aria-hidden="true" />
              <span>
                <strong>{name}</strong>
                {address}
              </span>
            </div>
            <iframe
              title={`Mapa de ${name}`}
              src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&output=embed`}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
              target="_blank"
              rel="noreferrer"
            >
              Ver en Google Maps
            </a>
          </section>
        ))}
      </div>
    </div>
  );
}

export function SiteFooter({ showInstagram = false }) {
  return (
    <footer className={showInstagram ? "footer-with-instagram" : undefined}>
      <div className="page-frame footer-community">
        <div className="ciu-membership">
          <a href="https://ciu.org.uy/" target="_blank" rel="noreferrer">
            <img src="/images/ciu-logo.png" alt="" width="192" height="90" />
            <span>Socio de la Cámara Inmobiliaria Uruguaya</span>
          </a>
        </div>
        {showInstagram && <InstagramSection />}
      </div>
      <div className="page-frame site-footer-row">
        <a
          className="brand"
          href="/"
          aria-label="Gonzalo Martínez Propiedades, inicio"
        >
          <BrandMark />
        </a>
        <span>© {new Date().getFullYear()} Gonzalo Martínez Propiedades</span>
        {!showInstagram && (
          <div className="footer-links">
            <a href={instagram.profileUrl} target="_blank" rel="noreferrer">
              <Instagram size={18} /> Instagram
            </a>
          </div>
        )}
      </div>
    </footer>
  );
}
