"""Notificaciones de consultas; los datos de contacto nunca se registran en logs."""

import logging
import os

import resend

logger = logging.getLogger(__name__)


def configured():
    return all(
        os.getenv(name, "").strip()
        for name in ("RESEND_API_KEY", "INQUIRY_EMAIL_TO", "INQUIRY_EMAIL_FROM")
    )


def send_inquiry(payload):
    if not configured():
        logger.error("La notificación por correo no está configurada")
        return
    resend.api_key = os.environ["RESEND_API_KEY"]
    resend.default_http_client = resend.RequestsClient(timeout=8)
    labels = {"buyer": "Consulta", "owner": "Propietario", "visit": "Solicitud de visita"}
    body = "\n".join(
        [
            f"Tipo: {labels[payload.intent]}",
            f"Nombre: {payload.name}",
            f"Contacto: {payload.contact}",
            f"Referencia: {payload.reference or 'Sin referencia'}",
            f"Preferencia: {payload.preference or 'Sin preferencia'}",
            "",
            "Mensaje:",
            payload.message or "Sin mensaje",
        ]
    )
    params = {
        "from": os.environ["INQUIRY_EMAIL_FROM"],
        "to": [os.environ["INQUIRY_EMAIL_TO"]],
        "subject": "Nueva consulta desde el sitio de GMP",
        "text": body,
    }
    if payload.contactKind == "email":
        params["reply_to"] = payload.contact
    try:
        resend.Emails.send(params, {"idempotency_key": f"inquiry/{payload.id}"})
    except Exception:
        logger.error("No se pudo enviar una notificación de consulta")
