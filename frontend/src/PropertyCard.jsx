import React from "react";
import {
  ArrowUpRight,
  Bath,
  BedDouble,
  Heart,
  MapPin,
  Maximize,
} from "lucide-react";
import PropertyImage from "./PropertyImage.jsx";
import { API } from "./api.js";
import {
  imageVariant,
  money,
  propertyImages,
  propertyKey,
  propertyPath,
} from "./property-utils.js";

export function FavoriteButton({ property, selected, onToggle }) {
  return (
    <button
      className={`favorite-button ${selected ? "is-favorite" : ""}`}
      type="button"
      aria-pressed={selected}
      aria-label={`${selected ? "Quitar de favoritos" : "Guardar en favoritos"}: ${property.title}`}
      onClick={() => onToggle(propertyKey(property))}
    >
      <Heart size={20} fill={selected ? "currentColor" : "none"} />
    </button>
  );
}

export default function PropertyCard({
  property: p,
  onQuickView,
  onToggleFavorite,
  favorite,
}) {
  const photos = propertyImages(p);
  return (
    <article className="card">
      <div className="card-media">
        <button
          className="card-image"
          onClick={() => onQuickView(p)}
          aria-label={`Ver ${p.title}`}
        >
          <PropertyImage
            src={imageVariant(p.image, API, 480)}
            srcSet={
              p.image?.startsWith("/api/images/")
                ? `${imageVariant(p.image, API, 480)} 480w, ${imageVariant(p.image, API, 960)} 960w`
                : undefined
            }
            sizes="(max-width: 600px) 100vw, (max-width: 850px) 50vw, 33vw"
            width="480"
            height="320"
            alt=""
            loading="lazy"
          />
        </button>
        <span className="badge" aria-hidden="true">
          {p.availability === "Reservada"
            ? "Reservada"
            : p.operation === "Venta"
              ? "En venta"
              : p.operation === "Alquiler"
                ? "En alquiler"
                : "En pozo"}
        </span>
        <span className="photo-count" aria-hidden="true">
          {photos.length} {photos.length === 1 ? "foto" : "fotos"}
        </span>
        <FavoriteButton
          property={p}
          selected={favorite}
          onToggle={onToggleFavorite}
        />
      </div>
      <div className="card-body">
        <p className="location">
          <MapPin size={13} />
          {p.location}
        </p>
        <h3>
          <a href={propertyPath(p)}>{p.title}</a>
        </h3>
        <p className="price">
          {money(p)}
          {p.operation === "Alquiler" && <small> / mes</small>}
        </p>
        <div className="features">
          {p.kind !== "Terreno" && (
            <>
              <span>
                <BedDouble size={16} />
                {p.bedrooms === 0 ? "Monoambiente" : `${p.bedrooms} dorm.`}
              </span>
              <span>
                <Bath size={16} />
                {p.bathrooms == null
                  ? "Baños a consultar"
                  : `${p.bathrooms} ${p.bathrooms === 1 ? "baño" : "baños"}`}
              </span>
            </>
          )}
          <span>
            <Maximize size={16} />
            {Number(p.area).toLocaleString("es-UY")} m²
          </span>
          <a href={propertyPath(p)} aria-label={`Ficha completa de ${p.title}`}>
            <ArrowUpRight size={18} />
          </a>
        </div>
      </div>
    </article>
  );
}
