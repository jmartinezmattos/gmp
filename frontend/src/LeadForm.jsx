import React, { useId, useRef, useState } from "react";
import { request } from "./api.js";
import { track } from "./analytics.js";
import { propertyKey, propertyMessage, whatsapp } from "./property-utils.js";

export default function LeadForm({
  intent = "buyer",
  property,
  config = { leadsEnabled: false },
  headingLevel = 3,
}) {
  const Heading = `h${headingLevel}`;
  const id = useId();
  const requestId = useRef(null);
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState([]);
  const [contactKind, setContactKind] = useState("phone");
  const [receipt, setReceipt] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (state === "sending") return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!requestId.current) requestId.current = crypto.randomUUID();
    setState("sending");
    setError("");
    setFieldErrors([]);
    try {
      const result = await request("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: requestId.current,
          name: data.name,
          contactKind,
          contact: data.contact,
          intent,
          message: data.message || "",
          preference: data.preference || "",
          consent: data.consent === "on",
          website: data.website || "",
          ...(property ? { reference: propertyKey(property) } : {}),
        }),
      });
      if (!result?.received)
        throw new Error(
          "No pudimos confirmar la recepción. Intentá nuevamente.",
        );
      setReceipt(result.id);
      setState("received");
      if (intent === "owner") track("owner_lead_submit");
      if (intent === "visit") track("visit_request", propertyKey(property));
    } catch (e) {
      setError(e.message);
      setFieldErrors((e.fields || []).map((field) => field.loc?.at(-1)));
      setState("idle");
    }
  }
  const title =
    intent === "owner"
      ? "Contanos sobre tu propiedad"
      : intent === "visit"
        ? "Solicitá una visita"
        : "Dejanos tu consulta";
  if (state === "received")
    return (
      <section className="lead-receipt" aria-live="polite">
        <Heading>Recibimos tu solicitud</Heading>
        <p>
          El equipo de GMP se pondrá en contacto por el medio que elegiste.
          {intent === "visit"
            ? " La visita queda pendiente de confirmación de disponibilidad."
            : ""}
        </p>
        <p className="receipt-reference">Comprobante: {receipt}</p>
        <button
          onClick={() => {
            setState("idle");
            requestId.current = null;
            setReceipt("");
          }}
        >
          Enviar otra consulta
        </button>
      </section>
    );
  if (!config.leadsEnabled)
    return (
      <section className="lead-alternative">
        <Heading>{title}</Heading>
        <p>Podés hablar directamente con GMP por WhatsApp o teléfono.</p>
        <a
          className="primary"
          href={whatsapp(
            property
              ? propertyMessage(
                  property,
                  typeof location !== "undefined" ? location.origin : "",
                  intent === "visit",
                )
              : intent === "owner"
                ? "Hola, tengo una propiedad para vender o alquilar y quisiera asesoramiento."
                : undefined,
          )}
          target="_blank"
          rel="noreferrer"
          onClick={() =>
            track("whatsapp_click", property && propertyKey(property))
          }
        >
          Escribir por WhatsApp
        </a>
        <a className="text-link" href="tel:+59894163486">
          Llamar al 094 163 486
        </a>
      </section>
    );
  return (
    <form
      className="lead-form"
      onSubmit={submit}
      aria-labelledby={`${id}-title`}
    >
      <Heading id={`${id}-title`}>{title}</Heading>
      {intent === "visit" && (
        <p>
          Indicá cuándo te gustaría ir. GMP confirmará día y hora; esta
          solicitud no reserva una visita.
        </p>
      )}
      <div className="lead-fields">
        <label>
          Tu nombre
          <input
            name="name"
            autoComplete="name"
            minLength={2}
            maxLength={100}
            required
            disabled={state === "sending"}
          />
        </label>
        <label>
          ¿Cómo preferís que te contactemos?
          <select
            value={contactKind}
            onChange={(e) => setContactKind(e.target.value)}
            disabled={state === "sending"}
          >
            <option value="phone">Teléfono</option>
            <option value="email">Email</option>
          </select>
        </label>
        <label>
          {contactKind === "phone" ? "Tu teléfono" : "Tu email"}
          <input
            key={contactKind}
            name="contact"
            aria-invalid={fieldErrors.includes("contact")}
            aria-describedby={
              fieldErrors.includes("contact")
                ? `${id}-contact-error`
                : undefined
            }
            type={contactKind === "phone" ? "tel" : "email"}
            autoComplete={contactKind === "phone" ? "tel" : "email"}
            minLength={5}
            maxLength={160}
            required
            disabled={state === "sending"}
          />
          {fieldErrors.includes("contact") && (
            <span id={`${id}-contact-error`} className="form-error">
              Revisá el teléfono o email elegido.
            </span>
          )}
        </label>
        {intent === "visit" && (
          <label>
            Día y franja de preferencia (hora de Uruguay)
            <input
              name="preference"
              placeholder="Ej.: martes de tarde"
              maxLength={160}
              disabled={state === "sending"}
            />
          </label>
        )}
        <label className="wide">
          {intent === "owner"
            ? "¿Qué inmueble querés vender o alquilar? (opcional)"
            : "¿Qué te gustaría consultar? (opcional)"}
          <textarea
            name="message"
            rows={4}
            maxLength={2000}
            disabled={state === "sending"}
          />
        </label>
      </div>
      <div className="form-honeypot" aria-hidden="true">
        <label>
          No completar este campo
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="consent">
        <input
          type="checkbox"
          name="consent"
          required
          disabled={state === "sending"}
        />
        <span>
          Autorizo a GMP a usar estos datos para responder mi solicitud.{" "}
          <a href="/privacidad" target="_blank" rel="noreferrer">
            Ver privacidad y conservación de datos
          </a>
          .
        </span>
      </label>
      <p className="form-help">
        No incluyas cédula, documentos ni información sensible. Podés pedir la
        eliminación de tu consulta al equipo de GMP.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={state === "sending"}>
        {state === "sending"
          ? "Enviando…"
          : intent === "visit"
            ? "Solicitar visita"
            : "Enviar consulta"}
      </button>
      <p role="status" className="sr-only">
        {state === "sending" ? "Enviando tu solicitud" : ""}
      </p>
    </form>
  );
}
