import React from "react";
import { ArrowUpRight } from "lucide-react";
import instagram from "./data/instagram.json";
export default function InstagramSection() {
  return (
    <section
      className="instagram-section"
      id="instagram"
      aria-labelledby="instagram-title"
    >
      <div className="instagram-heading">
        <p id="instagram-title">También estamos en Instagram</p>
        <a
          className="instagram-profile"
          href={instagram.profileUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>{instagram.handle}</span>
          <ArrowUpRight size={15} aria-hidden="true" />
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
              srcSet={
                instagram.assets[key].image.replace(".jpg", "-360.webp") +
                " 360w"
              }
              sizes="150px"
              alt=""
              width="360"
              height="360"
              loading="lazy"
              decoding="async"
            />
          </a>
        ))}
      </div>
    </section>
  );
}
