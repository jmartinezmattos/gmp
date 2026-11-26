import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function PropertyGallery({ property, api = "" }) {
  const images = property.images?.length ? property.images : [property.image];
  const [index, setIndex] = useState(0);
  const source = (path) => (path.startsWith("/api/") ? api + path : path);
  return (
    <div className="property-gallery">
      <div className="gallery-main">
        <img
          className="detail-image"
          src={source(images[index])}
          alt={`${property.title}, foto ${index + 1} de ${images.length}`}
        />
        {images.length > 1 && (
          <div className="gallery-controls">
            <button
              type="button"
              aria-label="Foto anterior"
              onClick={() =>
                setIndex((index + images.length - 1) % images.length)
              }
            >
              <ChevronLeft size={20} />
            </button>
            <span aria-live="polite">
              {index + 1} / {images.length}
            </span>
            <button
              type="button"
              aria-label="Foto siguiente"
              onClick={() => setIndex((index + 1) % images.length)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </div>
      {images.length > 1 && (
        <div
          className="gallery-thumbnails"
          aria-label="Fotografías de la propiedad"
        >
          {images.map((path, position) => (
            <button
              key={path}
              type="button"
              aria-label={`Ver foto ${position + 1}`}
              aria-pressed={position === index}
              onClick={() => setIndex(position)}
            >
              <img src={source(path)} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
