import React, { useState } from "react";
import {
  CalendarDays,
  Copy,
  MessageCircle,
  Printer,
  Share2,
} from "lucide-react";
import PropertyGallery from "./PropertyGallery.jsx";
import PropertyImage from "./PropertyImage.jsx";
import LeadForm from "./LeadForm.jsx";
import { FavoriteButton } from "./PropertyCard.jsx";
import { API } from "./api.js";
import { track } from "./analytics.js";
import {
  imageVariant,
  money,
  propertyKey,
  propertyMessage,
  propertyPath,
  whatsapp,
} from "./property-utils.js";

export default function PropertyDetail({
  property: p,
  origin = "",
  config,
  preview = false,
  token,
  favorite = false,
  onToggleFavorite = () => {},
  fullPage = false,
}) {
  const [intent, setIntent] = useState("buyer");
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
  function print() {
    document.documentElement.classList.add("printing-property");
    try {
      window.print();
    } finally {
      document.documentElement.classList.remove("printing-property");
    }
  }
  const fields = [
    ["Operación", p.operation],
    ["Disponibilidad", p.availability || "A confirmar"],
    ...(p.kind !== "Terreno"
      ? [
          ["Dormitorios", p.bedrooms === 0 ? "Monoambiente" : p.bedrooms],
          ["Baños", p.bathrooms ?? "A consultar"],
        ]
      : []),
    [
      p.areaLabel ||
        (p.kind === "Terreno" ? "Superficie de terreno" : "Superficie"),
      `${Number(p.area).toLocaleString("es-UY")} m²`,
    ],
    ...(p.landArea != null && p.landArea !== p.area
      ? [["Terreno", `${Number(p.landArea).toLocaleString("es-UY")} m²`]]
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
  const coord = p.latitude != null && p.longitude != null;
  return (
    <div className={`property-detail ${preview ? "property-preview" : ""}`}>
      {preview && (
        <p className="preview-banner">
          Vista previa privada · {p.published ? "Publicada" : "Borrador"}
        </p>
      )}
      <PropertyGallery property={p} api={API} token={token} />
      <PropertyImage
        className="print-photo"
        src={imageVariant(p.image, API, 960)}
        alt={p.title}
        token={token}
      />
      <div className="detail-body">
        <p className="eyebrow">
          {p.operation} · {p.kind}
        </p>
        {fullPage ? <h1>{p.title}</h1> : <h2>{p.title}</h2>}
        <p>{p.location}</p>
        <p className="price">
          {money(p)}
          {p.operation === "Alquiler" && <small> / mes</small>}
        </p>
        <p className="property-reference">Referencia: {propertyKey(p)}</p>
        {!preview && (
          <div className="property-contact-actions">
            <a
              className="primary"
              href={whatsapp(propertyMessage(p, origin))}
              target="_blank"
              rel="noreferrer"
              onClick={() => track("whatsapp_click", propertyKey(p))}
            >
              <MessageCircle size={18} /> Consultar por esta propiedad
            </a>
            <a
              className="secondary"
              href={whatsapp(propertyMessage(p, origin, true))}
              target="_blank"
              rel="noreferrer"
              onClick={() => track("visit_request", propertyKey(p))}
            >
              <CalendarDays size={18} /> Solicitar visita por WhatsApp
            </a>
          </div>
        )}
        <dl className="property-facts">
          {fields.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className="property-description">{p.description}</p>
        {!preview && (
          <>
            <small>
              Consultá disponibilidad y condiciones con nuestro equipo. Las
              visitas requieren confirmación.
            </small>
            <div className="property-tools">
              <button onClick={share}>
                <Share2 size={17} /> Compartir / copiar enlace
              </button>
              {fullPage ? (
                <button onClick={print}>
                  <Printer size={17} /> Imprimir / Guardar PDF
                </button>
              ) : (
                <a href={propertyPath(p)}>
                  <Printer size={17} /> Ver ficha completa e imprimir
                </a>
              )}
              <FavoriteButton
                property={p}
                selected={favorite}
                onToggle={onToggleFavorite}
              />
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
            <section className="property-inquiry" aria-label="Consulta directa">
              <div className="intent-options">
                <button
                  aria-pressed={intent === "buyer"}
                  onClick={() => setIntent("buyer")}
                >
                  Hacer una consulta
                </button>
                <button
                  aria-pressed={intent === "visit"}
                  onClick={() => setIntent("visit")}
                >
                  Solicitar una visita
                </button>
              </div>
              <LeadForm
                headingLevel={fullPage ? 2 : 3}
                key={intent}
                property={p}
                intent={intent}
                config={config}
              />
            </section>
          </>
        )}
        {p.sourceDetails?.length > 0 && (
          <details className="property-details">
            <summary>Ver características completas</summary>
            <dl>
              {p.sourceDetails.map((field, index) => (
                <div key={`${index}-${field.label}`}>
                  <dt>{field.label.toLocaleLowerCase("es-UY")}</dt>
                  <dd>{field.value}</dd>
                </div>
              ))}
            </dl>
          </details>
        )}
        {p.sourceUrl && (
          <a
            className="text-link publication-source"
            href={p.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            Ver publicación original
          </a>
        )}
        <div className="print-contact">
          <strong>Gonzalo Martínez Propiedades</strong>
          <p>094 163 486 · info@gonzalomartinez.com.uy</p>
          <p>La Paz: Batlle y Ordóñez 396 · Montevideo: Br. Artigas 1522</p>
          <p>{link}</p>
          <p>
            Ficha emitida el{" "}
            {new Date().toLocaleDateString("es-UY", {
              timeZone: "America/Montevideo",
            })}
            . Consultá vigencia, disponibilidad y condiciones con GMP.
          </p>
        </div>
        {!fullPage && !preview && (
          <a className="text-link full-property-link" href={propertyPath(p)}>
            <Copy size={17} /> Ver ficha completa
          </a>
        )}
      </div>
    </div>
  );
}
