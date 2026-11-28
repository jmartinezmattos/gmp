import React, { useState } from "react";
import {
  ArrowUpRight,
  Heart,
  Instagram,
  Mail,
  MapPin,
  Menu,
  Phone,
  X,
} from "lucide-react";
import instagram from "./data/instagram.json";

export function BrandMark() {
  return (
    <>
      <img src={instagram.assets.profile.image} alt="" width="64" height="64" />
      <span className="brand-name">
        Gonzalo Martínez<span>Propiedades</span>
      </span>
    </>
  );
}

export function SiteHeader({ favoriteCount = 0, onIntent }) {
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
      <aside className="topbar" aria-label="Ubicación y teléfono">
        <div>
          <span>
            <MapPin size={13} /> La Paz · Canelones · Montevideo
          </span>
          <a href="tel:+59894163486">
            <Phone size={13} /> 094 163 486
          </a>
        </div>
      </aside>
      <header className="site-header public-header">
        <a className="brand" href="/" title="Volver al inicio">
          <BrandMark />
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
          <a href="/propietarios" onClick={navigate()}>
            Vender mi propiedad
          </a>
          <a href="/?kind=Terreno#propiedades" onClick={navigate("Terreno")}>
            Tierras para desarrollos
          </a>
          <a className="favorite-nav" href="/favoritos" onClick={navigate()}>
            <Heart size={18} />
            <span>
              Favoritos{favoriteCount > 0 ? ` (${favoriteCount})` : ""}
            </span>
          </a>
          <a className="nav-contact" href="/#contacto" onClick={navigate()}>
            Hablemos <ArrowUpRight size={17} />
          </a>
        </nav>
      </header>
    </>
  );
}

export function ContactDetails() {
  return (
    <div className="contact-details">
      <a href="tel:+59894163486">
        <Phone size={18} />
        <span>094 163 486</span>
      </a>
      <a href="tel:+59894952668">
        <Phone size={18} />
        <span>094 952 668</span>
      </a>
      <a href="mailto:info@gonzalomartinez.com.uy">
        <Mail size={18} />
        <span>info@gonzalomartinez.com.uy</span>
      </a>
      <a href={instagram.profileUrl} target="_blank" rel="noreferrer">
        <Instagram size={18} />
        <span>Instagram oficial de GMP</span>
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
  );
}

export function SiteFooter({ onPrivacy }) {
  return (
    <footer>
      <div className="footer-main">
        <a className="brand" href="/">
          <BrandMark />
        </a>
        <p>Propiedades. Personas. Nuevos comienzos.</p>
        <div className="footer-links">
          <a href="/propietarios">Propietarios</a>
          <a href="/privacidad">Privacidad</a>
          <a href={instagram.profileUrl} target="_blank" rel="noreferrer">
            <Instagram size={18} /> Instagram
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Gonzalo Martínez Propiedades</span>
        <button onClick={onPrivacy}>Preferencias de estadísticas</button>
        <a href="/admin">
          Administración <ArrowUpRight size={14} />
        </a>
      </div>
    </footer>
  );
}
