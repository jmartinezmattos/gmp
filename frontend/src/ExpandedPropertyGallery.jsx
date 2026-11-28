import React, { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import PropertyImage from "./PropertyImage.jsx";
import GalleryPhoto from "./GalleryPhoto.jsx";
import { imageVariant } from "./property-utils.js";

export default function ExpandedPropertyGallery({
  images,
  index,
  setIndex,
  title,
  api,
  token,
  onClose,
}) {
  const dialogRef = useRef();
  const closeRef = useRef();
  const thumbnailsRef = useRef();
  const count = images.length;
  const source = (path, width = 1600) =>
    path.startsWith("/api/images/") ? imageVariant(path, api, width) : path;

  useEffect(() => {
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    dialog.showModal();
    closeRef.current.focus();
    document.documentElement.classList.add("image-viewer-open");
    return () => {
      if (dialog.open) dialog.close();
      document.documentElement.classList.remove("image-viewer-open");
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    const navigate = (event) => {
      if (event.key === "Tab") {
        const buttons = [...dialog.querySelectorAll("button:not(:disabled)")];
        const first = buttons[0],
          last = buttons.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
        return;
      }
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
        return;
      event.preventDefault();
      event.stopPropagation();
      setIndex((current) => {
        if (event.key === "Home") return 0;
        if (event.key === "End") return count - 1;
        return (current + (event.key === "ArrowLeft" ? count - 1 : 1)) % count;
      });
    };
    dialog.addEventListener("keydown", navigate);
    return () => dialog.removeEventListener("keydown", navigate);
  }, [count, setIndex]);

  useEffect(() => {
    thumbnailsRef.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [index]);

  return (
    <dialog
      className="gallery-lightbox"
      ref={dialogRef}
      aria-label={`Galería ampliada de ${title}`}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClose={(event) => {
        event.stopPropagation();
        onClose();
      }}
    >
      <div className="lightbox-header">
        <div>
          <h2>{title}</h2>
          <p aria-live="polite">
            Foto {index + 1} de {count}
          </p>
        </div>
        <button
          type="button"
          ref={closeRef}
          aria-label="Cerrar vista ampliada"
          onClick={onClose}
        >
          <X size={24} />
        </button>
      </div>
      <div className="lightbox-stage">
        <GalleryPhoto
          key={source(images[index])}
          className="lightbox-photo"
          src={source(images[index])}
          token={token}
          alt={`${title}, foto ampliada ${index + 1} de ${count}`}
        />
        {count > 1 && (
          <>
            <button
              className="lightbox-previous"
              type="button"
              aria-label="Foto anterior ampliada"
              onClick={() =>
                setIndex((current) => (current + count - 1) % count)
              }
            >
              <ChevronLeft size={28} />
            </button>
            <button
              className="lightbox-next"
              type="button"
              aria-label="Foto siguiente ampliada"
              onClick={() => setIndex((current) => (current + 1) % count)}
            >
              <ChevronRight size={28} />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div
          className="lightbox-thumbnails"
          ref={thumbnailsRef}
          aria-label="Elegir una foto ampliada"
        >
          {images.map((path, position) => (
            <button
              key={path}
              type="button"
              aria-label={`Ampliar foto ${position + 1}`}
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
    </dialog>
  );
}
