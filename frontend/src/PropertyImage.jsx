import React, { useState } from "react";

const fallback = "/images/property-placeholder.svg";

export default function PropertyImage({ src, alt, ...props }) {
  const [failed, setFailed] = useState(null);
  const image =
    typeof src === "string" && src.trim() && failed !== src ? src : fallback;
  return (
    <img {...props} src={image} alt={alt} onError={() => setFailed(src)} />
  );
}
