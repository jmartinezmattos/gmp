import React from "react";
import { ArrowUpRight, Instagram } from "lucide-react";
import instagram from "./data/instagram.json";
export default function InstagramSection() {
  return (
    <section
      className="instagram-section"
      id="instagram"
      aria-labelledby="instagram-title"
    >
      <div className="instagram-heading">
        <div>
          <p className="instagram-label">
            <Instagram size={20} /> Instagram de GMP
          </p>
          <h2 id="instagram-title">Seguinos en Instagram.</h2>
          <p>
            Recorridos y detalles de las propiedades que compartimos en nuestra
            cuenta oficial.
          </p>
        </div>
        <a
          className="instagram-profile"
          href={instagram.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>{instagram.handle}</span>
          <ArrowUpRight size={19} />
        </a>
      </div>
      <div className="instagram-gallery">
        {[
          ["entrance", "Entrada de una vivienda con fachada terracota"],
          ["garden", "Casa con jardín y techo de tejas"],
          ["brick", "Vivienda con fachada de ladrillo visto"],
        ].map(([key, description]) => (
          <a
            key={key}
            href={instagram.assets[key].sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Ver en Instagram: ${description}`}
          >
            <img
              src={instagram.assets[key].image}
              alt={description}
              width="640"
              height="640"
              loading="lazy"
            />
            <span className="instagram-photo-link">
              <Instagram size={16} />
              <ArrowUpRight size={18} />
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
