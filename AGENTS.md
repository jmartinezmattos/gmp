# GMP · Gonzalo Martínez Propiedades

Sitio de una sola inmobiliaria, en español de Uruguay. React + JavaScript + Vite en `frontend/`; FastAPI + SQLAlchemy en `backend/`. Referencia funcional: `../real-state-web`. Identidad y contactos propios de GMP.

- Conservar catálogo con filtros combinables, orden, ficha accesible y administración privada con alta, edición, publicación y borradores. Mantener apartados de propietarios y terrenos. No inventar testimonios, trayectoria ni precios reales.
- Gonzalo Martínez Propiedades tiene más de 30 años de experiencia en el sector inmobiliario. El usuario confirmó este dato y autorizó usarlo en los textos públicos.
- Gonzalo Martínez Propiedades es socio de la Cámara Inmobiliaria Uruguaya (CIU), https://ciu.org.uy/. El usuario confirmó este dato y autorizó usarlo en la web.
- El catálogo predeterminado usa FastAPI conectado a Neon: nueve propiedades reales y 45 fotografías importadas del sitio original de GMP el 26/11/2026. Snapshot en `frontend/src/data/properties.json`; originales en `frontend/public/images/properties/`. Mantener referencias, fuentes, descripciones y precios originales. `VITE_CATALOG_SOURCE=static` permite abrir explícitamente el snapshot; no recurrir a él silenciosamente si la API falla. El usuario autorizó conectar el proyecto Neon `soft-unit-21239214`, rama `production`, e importar este inventario real y sus fotos.
- Secretos exclusivamente en variables del servidor. No leer ni copiar configuraciones, credenciales, datos, cuentas o enlaces de despliegue de `real-state-web`. No crear claves administrativas predeterminadas.
- PostgreSQL y S3 privado para producción; SQLite solo local. La infraestructura del proyecto de referencia pertenece a otro cliente. No provisionar ni desplegar sin solicitud. No ejecutar seeds en bases reales.
- Mantener Argon2, JWT de una hora, issuer/audience GMP, bloqueo de intentos, validación de entradas e imágenes y CORS explícito. Solo administradores pueden escribir.
- Probar 360/390px, 768px y escritorio. Evitar overflow, conservar foco visible, diálogo nativo con Escape y retorno de foco y controles táctiles de 44px.
- Tras cambios grandes ejecutar `npm run check`, `python -m ruff check backend`, `python -m ruff format --check backend` y `python -m pytest --cov=backend.app --cov-report=term-missing`. Tras cambios de dependencias: `npm run security:js` y auditoría Python.
- No volver a agregar la casilla de autorización de uso de datos en los formularios públicos de consulta o visita. Informar la autorización exigida por la API en el botón o junto a él.
- Mantener README y FEATURES honestos sobre implementado, probado y pendiente. No publicar canonical o sitemap de un dominio aún no configurado.
