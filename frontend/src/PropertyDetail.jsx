import React, { useState } from "react";
import { ArrowLeft, ArrowUpRight, MessageCircle, Share2 } from "lucide-react";
import PropertyGallery from "./PropertyGallery.jsx";
import { API } from "./api.js";
import {
  money,
  propertyKey,
  propertyMessage,
  propertyPath,
  whatsapp,
} from "./property-utils.js";

export default function PropertyDetail({
  property: p,
  origin = "",
  preview = false,
  token,
  fullPage = false,
  backHref = "/#propiedades",
}) {
  const [notice, setNotice] = useState("");
  const link = `${origin}${propertyPath(p)}`;
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: p.title, url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setNotice("Enlace copiado.");
      }
    } catch (error) {
      if (error.name !== "AbortError")
        setNotice(`Podés copiar este enlace: ${link}`);
    }
  }
  const hasValue = (value) =>
    value !== null && value !== undefined && value !== "";
  const formatArea = (value) =>
    hasValue(value) && Number.isFinite(Number(value)) && Number(value) > 0
      ? `${Number(value).toLocaleString("es-UY")} m²`
      : null;
  const fields = [
    ...(p.kind !== "Terreno"
      ? [
          ...(hasValue(p.bedrooms)
            ? [["Dormitorios", p.bedrooms === 0 ? "Monoambiente" : p.bedrooms]]
            : []),
          ...(hasValue(p.bathrooms) ? [["Baños", p.bathrooms]] : []),
        ]
      : []),
    ...(formatArea(p.area)
      ? [
          [
            p.areaLabel ||
              (p.kind === "Terreno" ? "Superficie de terreno" : "Superficie"),
            formatArea(p.area),
          ],
        ]
      : []),
    ...(formatArea(p.landArea) && p.landArea !== p.area
      ? [["Superficie de terreno", formatArea(p.landArea)]]
      : []),
    ...(p.garage != null
      ? [["Garaje", p.garage === 0 ? "Sin garaje" : p.garage]]
      : []),
    ...(p.commonExpenses != null
      ? [
          [
            "Gastos comunes",
            p.commonExpenses === 0
              ? "Sin gastos comunes"
              : money({
                  price: p.commonExpenses,
                  currency: p.expensesCurrency || "UYU",
                }),
          ],
        ]
      : []),
    ...(p.verifiedAt
      ? [["Datos verificados", p.verifiedAt.split("-").reverse().join("/")]]
      : []),
  ];
  const normalize = (value) =>
    String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es-UY")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const descriptionText = normalize(p.description);
  const summaryLabels = new Set([
    "operacion",
    "ubicacion",
    "direccion",
    "precio",
    "precio venta",
    "dormitorios",
    "banos",
    "superficie",
    "superficie edificada",
    "superficie construida",
    "superficie terreno",
    "area",
    "terreno",
  ]);
  const detailedFields = (p.sourceDetails || []).filter(({ label, value }) => {
    const normalizedLabel = normalize(label);
    const normalizedValue = normalize(value);
    return (
      normalizedLabel &&
      normalizedValue &&
      !["no", "0", "false"].includes(normalizedValue) &&
      !summaryLabels.has(normalizedLabel) &&
      !fields.some(([name]) => normalize(name) === normalizedLabel) &&
      !(
        normalizedLabel.length >= 5 && descriptionText.includes(normalizedLabel)
      )
    );
  });
  const coord = p.latitude != null && p.longitude != null;
  return (
    <div className={`property-detail ${preview ? "property-preview" : ""}`}>
      {preview && (
        <p className="preview-banner">
          Vista previa privada · {p.published ? "Publicada" : "Borrador"}
        </p>
      )}
      {fullPage && (
        <a className="property-back-link" href={backHref}>
          <ArrowLeft size={16} aria-hidden="true" /> Volver a propiedades
        </a>
      )}
      <header className="property-heading">
        <p className="eyebrow">
          {p.kind} · {p.operation}
        </p>
        {fullPage ? <h1>{p.title}</h1> : <h2>{p.title}</h2>}
      </header>
      <PropertyGallery property={p} api={API} token={token} />
      <div className="property-image-meta">
        <p className="property-location-line">{p.location}</p>
        <p className="price">
          {money(p)}
          {p.operation === "Alquiler" && <small> / mes</small>}
        </p>
        <p className="property-reference">Referencia: {propertyKey(p)}</p>
      </div>
      <div className="detail-body property-content">
        {fields.length > 0 && (
          <dl className="property-facts">
            {fields.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="property-description">{p.description}</p>
        {!preview && (
          <>
            <div className="property-tools">
              <a
                className="primary"
                href={whatsapp(propertyMessage(p, origin))}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={18} aria-hidden="true" /> Consultar por
                WhatsApp
              </a>
              <button type="button" onClick={share}>
                <Share2 size={17} /> Compartir
              </button>
            </div>
            <p role="status">{notice}</p>
            {coord && (
              <section className="property-location">
                <h3>
                  Ubicación{" "}
                  {p.locationPrecision === "exact"
                    ? "del inmueble"
                    : "aproximada"}
                </h3>
                <p>
                  {p.locationPrecision === "exact"
                    ? "Ubicación publicada por GMP."
                    : "La referencia indica la zona; consultá la dirección al coordinar una visita."}
                </p>
                <a
                  className="text-link"
                  href={`https://www.openstreetmap.org/?mlat=${Number(p.latitude)}&mlon=${Number(p.longitude)}#map=${p.locationPrecision === "exact" ? 17 : 13}/${Number(p.latitude)}/${Number(p.longitude)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ver ubicación en el mapa
                </a>
              </section>
            )}
            {(p.videoUrl || p.tourUrl || p.planUrl) && (
              <section className="property-media">
                <h3>Conocé más de la propiedad</h3>
                {[
                  [p.videoUrl, "Ver vídeo"],
                  [p.tourUrl, "Ver recorrido virtual"],
                  [p.planUrl, "Ver plano"],
                ]
                  .filter(([href]) => href)
                  .map(([href, label]) => (
                    <a
                      key={label}
                      className="secondary"
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {label}
                    </a>
                  ))}
              </section>
            )}
          </>
        )}
        {detailedFields.length > 0 && (
          <details className="property-details">
            <summary>Ver características completas</summary>
            <dl>
              {detailedFields.map((field, index) => (
                <div key={`${index}-${field.label}`}>
                  <dt>{field.label.toLocaleLowerCase("es-UY")}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        {!fullPage && !preview && (
          <a className="text-link full-property-link" href={propertyPath(p)}>
            <ArrowUpRight size={17} /> Ver ficha completa
          </a>
        )}
      </div>
    </div>
  );
}
