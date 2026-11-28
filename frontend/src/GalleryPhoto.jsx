import React, { useCallback, useState } from "react";
import PropertyImage from "./PropertyImage.jsx";

export default function GalleryPhoto({ className, src, ...props }) {
  const [loaded, setLoaded] = useState(false);
  const imageRef = useCallback(
    (image) => {
      if (
        image?.complete &&
        image.naturalWidth > 0 &&
        (!src || image.getAttribute("src") === src)
      )
        setLoaded(true);
    },
    [src],
  );

  return (
    <>
      <PropertyImage
        {...props}
        ref={imageRef}
        src={src}
        className={className}
        data-loading={!loaded || undefined}
        onLoad={() => setLoaded(true)}
      />
      {!loaded && (
        <span className="gallery-loading" role="status">
          <span className="gallery-spinner" aria-hidden="true" />
          Cargando imagen…
        </span>
      )}
    </>
  );
}
