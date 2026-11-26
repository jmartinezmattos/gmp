# GMP · Gonzalo Martínez Propiedades

Modernización del sitio de GMP basada en las prestaciones de `../real-state-web`, con identidad propia, React/Vite y FastAPI. El catálogo contiene **9 propiedades únicas y 45 fotografías reales** importadas del sitio original de GMP el 26 de noviembre de 2026. Los precios y características corresponden a las fichas publicadas al descargarlas; no hay sincronización automática.

## Vista previa

Node 22.12+ y Python 3.13. Desde la raíz:

```powershell
npm install
npm run dev
```

Abrir http://127.0.0.1:5175. GMP usa los puertos 5175 y 8006 para convivir con el proyecto de referencia. El catálogo estático funciona sin base ni backend. El panel `/admin` siempre requiere una API real; no hay cuentas ni contraseñas predeterminadas.

## Catálogo importado

`frontend/src/data/properties.json` es la fuente hardcodeada y editable. Cada propiedad conserva su referencia original, precio y moneda, descripción, características, URLs de origen y fecha de importación. Las 45 fotografías están descargadas en `frontend/public/images/properties/<referencia>/`; la web no las carga del servidor antiguo. Las fichas incluyen galería, miniaturas y características completas.

La portada antigua repetía `189CAQ`: se importó una sola vez. Son ocho anuncios de venta y uno de alquiler. La chacra de Pando se presenta en terrenos para desarrollos; sus 24 hectáreas se convierten a 240.000 m². El baño de esa chacra no figura en la ficha: se conserva sin dato, sin inventar un valor. Los títulos se resumieron para facilitar la lectura; las descripciones se conservaron.

Para repetir **explícitamente** la descarga y reemplazar el snapshot local:

```powershell
.venv/Scripts/python scripts/import_legacy_properties.py --write-catalog
```

Ese comando requiere Internet y Pillow (incluido en las dependencias Python). No se ejecuta al iniciar ni compilar, no envía formularios y no escribe en bases de datos. Conserva las páginas descargadas en `output/legacy-import/`, ignorado por Git. La conexión a Neon queda pendiente hasta recibir la configuración del usuario.

## API y administración

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements-dev.lock.txt
.venv/Scripts/python -m backend.seed
```

El seed explícito inicializa SQLite y agrega ejemplos solo si está vacío. No ejecutarlo sobre datos reales. Copiar `.env.example` a `.env` y asignar a `ADMIN_TOKEN` una clave aleatoria de al menos 32 caracteres. No se incluye ninguna clave real. Crear el usuario con contraseña oculta:

```powershell
.venv/Scripts/python -m backend.create_admin --username gmp
.venv/Scripts/python -m uvicorn backend.app:app --reload --port 8006
```

Para conectar el catálogo con la API en una fase posterior, copiar `frontend/.env.example` a `frontend/.env.local`, poner `VITE_CATALOG_SOURCE=api` y reiniciar Vite. `VITE_API_URL` vacío utiliza el proxy local. El JSON importado es independiente del backend: editar desde el panel no lo modifica ni se sincroniza con él. El seed de backend contiene ejemplos y no carga las propiedades reales importadas.

El administrador crea y edita propiedades, elige moneda/operación/tipo y publica o guarda borradores. Las sesiones duran una hora y se conservan en memoria del navegador. Restablecer contraseña revoca sesiones anteriores. Cinco fallos bloquean la cuenta durante 15 minutos.

## Producción

No se han creado ni usado servicios de la inmobiliaria de referencia. El frontend con catálogo estático se puede compilar sin backend. Para la fase con base de datos, desplegar frontend Vite y backend FastAPI en servicios independientes. El backend admite PostgreSQL (`DATABASE_URL` con TLS) y almacenamiento S3 privado. Su esquema administrativo actual admite una foto por propiedad; las galerías completas están implementadas en el catálogo estático y requerirán ampliar ese esquema al migrar. El límite API es 5 MB; en Vercel utilizar menos de 4 MB por su límite de petición. Nunca guardar datos en SQLite ni en el filesystem efímero de producción.

Al activar la API, configurar `VITE_CATALOG_SOURCE=api`, `VITE_API_URL` del backend y `ALLOWED_ORIGINS` con el origen HTTPS exacto del frontend. Reconstruir después de cambiar variables. `frontend/vercel.json` incluye rutas SPA y cabeceras. No se ha desplegado ni se ha cambiado el dominio de GMP. Las rutas `/admin` están excluidas de robots; la autorización la aplica la API.

Los enlaces de WhatsApp, teléfono y correo abren el servicio correspondiente; no se envían mensajes automáticamente. No se simula recepción de consultas ni reservas de visitas. El inventario se importó al frontend estático, sin alterar el sitio original ni conectar una base de datos.

## Verificación

```powershell
npm run check
npm run security:js
.venv/Scripts/python -m ruff check backend
.venv/Scripts/python -m ruff format --check backend
.venv/Scripts/python -m pytest --cov=backend.app --cov-report=term-missing
.venv/Scripts/python -m pip_audit -r backend/requirements.lock.txt --strict
```

Los tests de API usan SQLite aislado; el almacenamiento se simula. No demuestran conexión con PostgreSQL ni S3 reales. Las fotos del catálogo proceden de las publicaciones originales de GMP; las imágenes de portada y presentación siguen siendo ilustrativas de Unsplash. Las tipografías Sora y DM Sans se cargan de Google Fonts, con alternativas del sistema.
