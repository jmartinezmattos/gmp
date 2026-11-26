# GMP · Gonzalo Martínez Propiedades

Sitio de GMP con React/Vite y FastAPI/SQLAlchemy. Conserva **9 propiedades reales y 45 fotografías** importadas del sitio original el 26/11/2026. Precios, referencias, fuentes, descripciones y características corresponden a esas publicaciones; no hay sincronización automática con el sitio anterior ni con portales.

## Desarrollo

Node 22.12+ y Python 3.13. Desde la raíz:

```powershell
npm install
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements-dev.lock.txt
```

`.env.local` de la raíz contiene las variables descargadas por Neon y está ignorado por Git. FastAPI lo carga; Vite solo expone variables con prefijo `VITE_`. Iniciar en dos terminales:

```powershell
.venv/Scripts/python -m uvicorn backend.app:app --reload --port 8006
npm run dev
```

Abrir http://127.0.0.1:5175. El catálogo usa la API por defecto; `/api` pasa por el proxy de Vite a FastAPI. Un fallo muestra un error y permite reintentar sin sustituir datos por el snapshot. Para abrir explícitamente el snapshot sin backend, configurar `VITE_CATALOG_SOURCE=static` en `.env.local` y reiniciar Vite. `/admin` siempre requiere API real.

## Neon e inventario

Proyecto GMP `soft-unit-21239214`, organización `org-long-pond-84958376`, rama `production`, región `aws-us-east-2`. `neon.ts` declara el bucket privado `uploads`. PostgreSQL guarda las propiedades, fuentes y galerías relacionadas en `property_images`; las fotos están en Object Storage. Se guardan claves de objetos, sin URLs firmadas ni credenciales. FastAPI sirve las fotos por `/api/images/{clave}` con credenciales del servidor.

Configuración inicial solicitada:

```powershell
npm i -g neon@latest
neon init -y --org-id org-long-pond-84958376 --project-id soft-unit-21239214 --branch production --services postgres,object-storage
neon deploy
```

En otro checkout, usar `neon link` con los mismos identificadores y rama. No crear un proyecto sustituto. Variables del servidor: `DATABASE_URL` agrupada para la app, `DATABASE_URL_UNPOOLED` directa para migraciones, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` y opcionalmente `S3_BUCKET=uploads`. Se conservan SQLAlchemy con psycopg 3 y boto3 con direccionamiento S3 por ruta. `ADMIN_TOKEN` y `ALLOWED_ORIGINS` son configuración propia de GMP; ver `.env.example`.

Migraciones SQL versionadas en `backend/migrations/`, registradas con checksum en PostgreSQL. No se ejecutan automáticamente al iniciar:

```powershell
.venv/Scripts/python -m backend.migrate
.venv/Scripts/python -m backend.import_catalog
.venv/Scripts/python -m backend.import_catalog --apply
```

El segundo comando solo muestra la vista previa. `--apply` importa el inventario real sin ejemplos; conserva los bytes originales y utiliza claves deterministas. Repetirlo no duplica propiedades ni fotos. Si una ficha existente difiere del snapshot, se detiene sin sobrescribir cambios administrativos. No elimina objetos ni propiedades. El seed de demostración está bloqueado fuera de SQLite local.

El snapshot permanece en `frontend/src/data/properties.json` y las fotos en `frontend/public/images/properties/`. `189CAQ`, repetida en la portada antigua, se importó una sola vez. Son ocho anuncios de venta y uno de alquiler. La chacra de Pando figura como terreno, con 24 hectáreas convertidas a 240.000 m² y baño sin dato. Para repetir explícitamente la descarga original, sin escribir en Neon:

```powershell
.venv/Scripts/python scripts/import_legacy_properties.py --write-catalog
```

## Administración

No se crean usuarios, contraseñas ni claves administrativas predeterminadas. Para habilitar `/admin`, establecer `ADMIN_TOKEN` con una clave aleatoria de al menos 32 caracteres en el entorno del servidor y crear el usuario mediante contraseña oculta:

```powershell
.venv/Scripts/python -m backend.create_admin --username gmp
```

El panel permite crear, editar, publicar y guardar borradores. Conserva galería y fuentes al editar. Subir otra foto la agrega a la galería y la establece como portada; todavía no hay controles para eliminar o reordenar fotos. Sesiones JWT de una hora en memoria del navegador, issuer/audience de GMP, Argon2, bloqueo durante 15 minutos tras cinco fallos y revocación al restablecer contraseña.

## Alojamiento

Los servicios de datos de Neon están configurados; `neon deploy` no publica el alojamiento web. Para publicar GMP, desplegar frontend Vite y backend FastAPI, configurar `VITE_CATALOG_SOURCE=api`, `VITE_API_URL` con el backend HTTPS y `ALLOWED_ORIGINS` con el origen exacto del frontend. Reconstruir tras cambiar variables de Vite. Copiar secretos al entorno del backend, nunca al cliente. No usar SQLite ni filesystem efímero en producción.

El límite API de subida es 5 MB; en Vercel usar menos de 4 MB por su límite de petición. `frontend/vercel.json` incluye rutas SPA y cabeceras; `/admin` está excluido de robots. No se publica canonical ni sitemap de un dominio sin configurar. No se usaron servicios, datos ni credenciales del proyecto de referencia.

WhatsApp, teléfono y correo abren la aplicación correspondiente; no envían mensajes automáticamente. Portada y presentación usan imágenes ilustrativas; las fotos del catálogo son reales. Sora y DM Sans se cargan desde Google Fonts con alternativas del sistema.

## Verificación

```powershell
npm run check
npm run security:js
.venv/Scripts/python -m ruff check backend
.venv/Scripts/python -m ruff format --check backend
.venv/Scripts/python -m pytest --cov=backend.app --cov-report=term-missing
.venv/Scripts/python -m pip_audit -r backend/requirements.lock.txt --strict
```

Los tests usan SQLite aislado y S3 simulado: autenticación, borradores, publicación, galería, fuentes e importación repetible. Para verificar los servicios reales con ambas apps iniciadas:

```powershell
npm run build
.venv/Scripts/python -m backend.verify_neon
```

Este verificador solo lee: compara las nueve fichas en PostgreSQL y en API con el snapshot, descarga las 45 fotos de S3 y del proxy de la app y compara SHA-256, comprueba el rechazo de acceso anónimo al bucket y busca secretos del servidor en el JavaScript compilado. No crea datos de prueba ni cuentas en producción.

Validado el 26/11/2026 primero en una rama temporal y luego en `production`: nueve fichas, 45 fotos idénticas por SHA-256 y bucket privado con respuesta anónima 403. La rama temporal se eliminó. Pasaron `npm run check` (11 tests frontend y build), 20 tests backend con 97,67 % de cobertura de `backend.app`, Ruff y ambas auditorías sin vulnerabilidades conocidas. Playwright verificó 360, 390, 768 y 1440 px: sin overflow, galería funcional, controles de 44 px, Escape y retorno de foco. La cuenta administrativa y el alojamiento web siguen pendientes; sin `ADMIN_TOKEN`, la administración devuelve 503. Los tests muestran una advertencia de deprecación de Starlette sobre httpx, sin fallos.
