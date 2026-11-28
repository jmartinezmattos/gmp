import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import PropertyImage from "./PropertyImage.jsx";
import GalleryPhoto from "./GalleryPhoto.jsx";
import ExpandedPropertyGallery from "./ExpandedPropertyGallery.jsx";
import { imageVariant } from "./property-utils.js";

export default function PropertyGallery({ property, api = "", token }) {
  const photos = property.images?.filter(Boolean) || [];
  const images = photos.length ? photos : [property.image || ""];
  const [position, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const index = position % images.length;
  const source = (path, width = 960) =>
    path?.startsWith("/api/images/") ? imageVariant(path, api, width) : path;
  function navigateWithKeyboard(event) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      setIndex(
        (current) =>
          (current + (event.key === "ArrowLeft" ? images.length - 1 : 1)) %
          images.length,
      );
    }
  }
  return (
    <div className="property-gallery">
      <div className="gallery-main" role="group" aria-label="Galería de fotos">
        <GalleryPhoto
          key={source(images[index])}
          className="detail-image"
          src={source(images[index])}
          token={token}
          alt={`${property.title}, foto ${index + 1} de ${images.length}`}
        />
        {images[index] && (
          <button
            type="button"
            className="gallery-expand"
            onClick={() => setExpanded(true)}
          >
            Ampliar foto
          </button>
        )}
        {images.length > 1 && (
          <div className="gallery-controls">
            <button
              type="button"
              aria-label="Foto anterior"
              onKeyDown={navigateWithKeyboard}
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
              onKeyDown={navigateWithKeyboard}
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
              <PropertyImage
                src={source(path, 160)}
                alt=""
                loading="lazy"
                token={token}
                width="160"
                height="106"
              />
            </button>
          ))}
        </div>
      )}
      {expanded && (
        <ExpandedPropertyGallery
          images={images}
          index={index}
          setIndex={setIndex}
          title={property.title}
          api={api}
          token={token}
          onClose={() => setExpanded(false)}
        />
      )}
    </div>
  );
}
