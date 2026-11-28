import React, { useEffect, useState } from "react";
import { API } from "./api.js";

const fallback = "/images/property-placeholder.svg";

export default function PropertyImage({ src, alt, token, onLoad, ...props }) {
  const [failed, setFailed] = useState(null);
  const [privateImage, setPrivateImage] = useState(null);
  const protectedSource = Boolean(
    token &&
    typeof src === "string" &&
    (src.startsWith("/api/images/") ||
      (API && src.startsWith(`${API}/api/images/`))),
  );
  useEffect(() => {
    if (!protectedSource) return;
    const controller = new AbortController();
    let objectUrl;
    fetch(src, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (
          !response.ok ||
          !/^image\/(jpeg|png|webp)/.test(
            response.headers.get("Content-Type") || "",
          )
        )
          throw new Error("Imagen no disponible");
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setFailed(null);
        setPrivateImage({ src, url: objectUrl });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(src);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, token, protectedSource]);
  const image =
    typeof src === "string" && src.trim() && failed !== src
      ? protectedSource
        ? privateImage?.src === src
          ? privateImage.url
          : fallback
        : src
      : fallback;
  const awaitingPrivateImage =
    protectedSource && failed !== src && privateImage?.src !== src;
  return (
    <img
      {...props}
      srcSet={protectedSource || image === fallback ? undefined : props.srcSet}
      src={onLoad && awaitingPrivateImage ? undefined : image}
      alt={alt}
      onLoad={onLoad}
      onError={() => setFailed(src)}
    />
  );
}
