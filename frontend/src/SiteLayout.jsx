import React, { useState } from "react";
import {
  ArrowUpRight,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Phone,
  X,
} from "lucide-react";
import InstagramSection from "./InstagramSection.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import instagram from "./data/instagram.json";
import { ownerMessage, whatsapp } from "./property-utils.js";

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

export function SiteHeader({ onIntent, hidePhone = false }) {
  const [open, setOpen] = useState(false);
  const navigate = (intent) => (event) => {
    setOpen(false);
    onIntent?.(intent, event);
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
            <MapPin size={13} /> La Paz · Canelones · Montevideo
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
          <a href="/?operation=Venta#propiedades" onClick={navigate("Venta")}>
            Comprar
          </a>
          <a
            href="/?operation=Alquiler#propiedades"
            onClick={navigate("Alquiler")}
          >
            Alquilar
          </a>
          <a
            href={whatsapp(ownerMessage)}
            target="_blank"
            rel="noreferrer"
            aria-label="Vender o alquilar por WhatsApp"
            onClick={navigate()}
          >
            Vender o alquilar
          </a>
          <a className="nav-contact" href="/#contacto" onClick={navigate()}>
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
      <a href="tel:+59894163486">
        <Phone size={18} />
        <span>094 163 486</span>
      </a>
      <a href="mailto:info@gonzalomartinez.com.uy">
        <Mail size={18} />
        <span>info@gonzalomartinez.com.uy</span>
      </a>
      {showInstagram && (
        <a href={instagram.profileUrl} target="_blank" rel="noreferrer">
          <Instagram size={18} />
          <span>Instagram</span>
        </a>
      )}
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
  );
}

export function SiteFooter({ showInstagram = false }) {
  return (
    <footer className={showInstagram ? "footer-with-instagram" : undefined}>
      {showInstagram && <InstagramSection />}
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
        <a className="site-footer-admin" href="/admin">
          Administración <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
