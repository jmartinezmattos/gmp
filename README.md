> Publicado: administración de barrios por departamento y ciudad, y controles para elegir qué datos se muestran en la ubicación de una propiedad. La migración `003_neighborhoods.sql` incorporó 22 ubicaciones iniciales editables y conservó el texto de las propiedades existentes. El backend `dpl_4w5Q4RHEHJw8UjgtL574aBdTprTs` y el frontend `dpl_F58m7CdpsV4emz8xHhUwLbeaktT8` están publicados; la API y la portada responden correctamente. Los nombres iniciales de Montevideo se basan en la [Intendencia de Montevideo](https://montevideo.gub.uy/sites/default/files/biblioteca/2023cvmibarrio.pdf) y Villamonte en la [Intendencia de Canelones](https://www.imcanelones.gub.uy/sites/default/files/pagina_sitio/archivos_adjuntos/decreto_0024_16._articulado_0.pdf). Centro de La Paz se incluye como zona comercial orientativa.

# GMP · Gonzalo Martínez Propiedades

La dirección pública vigente es **https://www.gmp.uy**. En producción, `PUBLIC_SITE_URL=https://www.gmp.uy` configura el dominio canónico y habilita la indexación y el sitemap; las versiones de vista previa siguen en `noindex`. Las referencias a `gmp-frontend-omega.vercel.app` que aparecen en el historial son direcciones anteriores y no deben usarse como enlace público.

Las notificaciones de nuevas consultas por Resend están publicadas en el backend y el panel, y la migración `004_notification_settings.sql` está aplicada. El servidor tiene configurados `RESEND_API_KEY`, `INQUIRY_EMAIL_TO` y `INQUIRY_EMAIL_FROM`; los avisos están habilitados en Consultas. El remitente temporal `onboarding@resend.dev` solo permite enviar al correo asociado con la cuenta de Resend, condición aún no verificada mediante un envío. Una consulta se guarda antes de intentar el correo; si falla el envío, queda en la bandeja y no hay reintento automático.

> El sitio público vive en `frontend/` y la administración independiente en `frontend_admin/`. El sitio público ya no enlaza ni sirve `/admin`. El panel está publicado en `https://gmp-frontend-admin.vercel.app`; `admin.gmp.uy` está asignado al proyecto, pero su DNS externo aún no resuelve.

Sitio de GMP con React/Vite y FastAPI/SQLAlchemy. Conserva **9 propiedades reales y 45 fotografías** importadas del sitio original el 26/11/2026. Precios, referencias, fuentes, descripciones y características corresponden a esas publicaciones; no hay sincronización automática con el sitio anterior ni con portales.

## Refinamiento visual de la portada

El refinamiento está implementado en el repositorio y se verificó en Chromium en 360, 390, 768, 1024, 1280, 1440 y 1920 px. Las capturas locales de referencia y del nuevo diseño están en `output/playwright/gmp-refinement/`. La versión desplegada sigue siendo la referencia pública anterior.

## Implementación del benchmark · publicada el 27/11/2026

Los cambios están publicados en https://gmp-frontend-omega.vercel.app, con API en https://gmp-backend.vercel.app. Frontend `dpl_JDGXLiAJjBCUe3HdS6fquW68JAuc` y backend `dpl_2sESwAjce1J3c9qWmo2mXXVEMfHv`, promovidos después de verificar sus builds de producción. La migración 002 se ensayó sobre una rama que copia solo el esquema y luego se aplicó en GMP; los hashes de las nueve propiedades y sus 46 asociaciones de fotos permanecieron idénticos. El snapshot original conserva sus 45 fotos.

El formulario de Contacto se activó en producción el 30/11/2026. Las consultas llegan a la bandeja de administración y vencen a los 90 días. La purga de consultas vencidas sigue siendo manual. WhatsApp y teléfono están activos. Ver [BENCHMARK.md](BENCHMARK.md) y [IMPLEMENTACION.md](IMPLEMENTACION.md).

Incluye fichas con HTML renderizado y metadatos propios, búsqueda por ubicación, tipo, operación y referencia, recepción de consultas y solicitudes de visita, bandeja privada, estados comerciales, vista previa y auditoría. Añade variantes de imágenes, fuentes locales, administración diferida, ficha imprimible. Mantiene la identidad, la rambla, el inventario y las galerías existentes.

La versión local retira la página `/propietarios`. El botón de la portada y los accesos para vender o alquilar desde el menú y las páginas de zona abren WhatsApp con el mensaje de consulta de GMP.

Para revisar sin conectar Neon ni S3, abrir dos terminales:

```powershell
.venv/Scripts/python -m backend.local_review
```

```powershell
$env:VITE_API_URL=''
$env:VITE_CATALOG_SOURCE='api'
npm run build
npm run preview:local --workspace frontend
```

Abrir http://127.0.0.1:5176. Usa SQLite y archivos en `output/local-review/`; genera una contraseña aleatoria local en `output/local-review/session.json`, ignorado por Git. No modifica el catálogo real. El HTML público se verifica en este servidor; `npm run dev` conserva la experiencia SPA de desarrollo en 5175.

## Auditoría del 27/11/2026

Ver [AUDIT.md](AUDIT.md) para hallazgos, evidencia, mediciones y pendientes. Las correcciones de esta auditoría están **publicadas en Vercel**: portada WebP responsiva, accesibilidad, enlaces de fichas y filtros en URL, prevención de respuestas obsoletas, aviso al descartar cambios, orden de fotos, fallback de imágenes, límites de subida reforzados y ajustes de indexación/rutas. Se conserva el inventario real y no se agregaron dependencias al producto. Frontend actual: `dpl_7GXEByvgg2A17tH7L6YJWJZ2rwbN`; API: `dpl_5wroB8mrxeKiCdTA5gsSgTWtcrg5`, ambos `READY`.

Las fichas incluyen «Ampliar foto»: abre un visor que ocupa la pantalla, con foto completa sin recorte, contador, flechas, miniaturas y navegación por teclado. Escape o el botón de cierre vuelve a la ficha, conserva la foto elegida y devuelve el foco a «Ampliar foto». Probado localmente en 360, 390, 768, 1024, 1440 y 1920 px y en producción en 360, 390, 768 y 1440 px, sin overflow y con controles de al menos 44 px. Pasó `npm run check` con 24 tests frontend.

## Desarrollo

En la versión local se retiraron la página de privacidad y sus preferencias, y se desactivó la recopilación de estadísticas del navegador. Los registros existentes y las protecciones del servidor se conservan. Cambio pendiente de publicación.

Mejora de filtros del catálogo publicada el 27/11/2026: etiquetas sobre los desplegables en escritorio/tablet, barrio con mayor ancho, controles de altura uniforme, iconos y flechas coherentes y valores activos destacados en verde. En móvil se conserva la distribución compacta de etiqueta y campo. Se mantienen los valores, filtros combinados, URL y limpieza existentes. Verificado localmente y en la web pública en 360, 390, 768, 1024, 1440 y 1920 px, sin overflow y con controles de al menos 44 px. Axe local sin incidencias en el grupo; pasó `npm run check` (24 tests y build). Despliegue `dpl_7GXEByvgg2A17tH7L6YJWJZ2rwbN` en estado `READY`, con estilos idénticos por SHA-256 al build local antes de promoverlo. En producción se comprobaron filtros combinados (cuatro resultados para La Paz, dos dormitorios y un baño), limpieza que restituye las nueve propiedades y consola sin errores. La consulta de errores de ejecución devolvió cero registros. Solo se actualizó el frontend. Capturas en `output/playwright/filters-published-*.png`.

Node 24.x y Python 3.13. Desde la raíz:

```powershell
npm install
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/requirements-dev.lock.txt
```

`.env.local` de la raíz contiene las variables descargadas por Neon y está ignorado por Git. FastAPI lo carga; Vite solo expone variables con prefijo `VITE_`. Iniciar en dos terminales:

```powershell
npm run dev:backend
npm run dev
```

`npm run dev:backend` usa el Python de `.venv` si está disponible.

Abrir http://127.0.0.1:5175. El catálogo usa la API por defecto; `/api` pasa por el proxy de Vite a FastAPI. Un fallo muestra un error y permite reintentar sin sustituir datos por el snapshot. Para abrir explícitamente el snapshot sin backend, configurar `VITE_CATALOG_SOURCE=static` en `.env.local` y reiniciar Vite. El nuevo panel local se inicia con `npm run dev:admin` y abre en http://127.0.0.1:5176; siempre requiere la API real o la rama de prueba configurada.

## Neon e inventario

Proyecto GMP `soft-unit-21239214`, organización `org-long-pond-84958376`, rama `production`, región `aws-us-east-2`. `neon.ts` declara el bucket privado `uploads`. PostgreSQL guarda las propiedades, fuentes y galerías relacionadas en `property_images`; las fotos están en Object Storage. Se guardan claves de objetos, sin URLs firmadas ni credenciales. FastAPI sirve las fotos por `/api/images/{clave}` con credenciales del servidor.

Configuración inicial solicitada:

```powershell
npm i -g neon@latest
neon init -y --org-id org-long-pond-84958376 --project-id soft-unit-21239214 --branch production --services postgres,object-storage
neon deploy
```

En otro checkout, usar `neon link` con los mismos identificadores y rama. No crear un proyecto sustituto. Variables del servidor: `DATABASE_URL` agrupada para la app, `DATABASE_URL_UNPOOLED` directa para migraciones, `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` y opcionalmente `S3_BUCKET=uploads`. Se conservan SQLAlchemy con psycopg 3 y boto3 con direccionamiento S3 por ruta. `ADMIN_TOKEN` y `ALLOWED_ORIGINS` son configuración propia de GMP; ver `.env.example`.

El orden manual de publicaciones está publicado en el panel: se puede arrastrar cada propiedad o usar las flechas y luego seleccionar «Guardar nuevo orden» para actualizar el catálogo, mientras que el público puede seguir ordenando por precio. La migración `005_property_order.sql` se ensayó en la rama local y se aplicó en producción. Backend `dpl_8CgUV3JakJ6qqdNEDEz4VeaPnr7n` y panel `dpl_ErkRKUGAxCVQEjPRvzdgbvX9KiBx`, ambos comprobados antes de su promoción. Se verificaron el catálogo público y el rechazo de acceso administrativo anónimo; queda pendiente comprobar el flujo con una sesión administrativa real.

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

No se crean usuarios ni contraseñas predeterminadas. `ADMIN_TOKEN` está configurado con una clave aleatoria en el backend de Vercel y en `.env.local`, sin exponerla al frontend. La cuenta administrativa solicitada ya fue creada y su login público fue verificado. Las credenciales se guardan únicamente en `.usuario`, excluido de Git y de los despliegues. Para crear o restablecer una cuenta mediante contraseña oculta, el comando usa la conexión de GMP a Neon:

```powershell
.venv/Scripts/python -m backend.create_admin --username gmp
```

El panel permite crear, editar, publicar, guardar borradores y eliminar propiedades. «Eliminar», junto a «Editar», abre un diálogo con el nombre de la propiedad y las opciones de cancelar o confirmar. El borrado exige autenticación y elimina la ficha y sus asociaciones de fotos; no borra objetos del bucket S3 que puedan estar compartidos con otras fichas.

El editor admite seleccionar varias fotos juntas (JPEG/PNG/WebP de hasta 4 MB cada una; hasta 100 fotos por propiedad). Muestra miniaturas, permite elegir portada y quitar cada imagen. Las fotos nuevas se agregan conservando la portada; si se quita la portada, la siguiente foto ocupa su lugar. Las altas, bajas y cambios de portada se aplican al guardar y se conservan las fuentes de la ficha. Se exige al menos una foto para guardar. Si una subida falla, se informa qué archivo falló y se conservan las fotos subidas correctamente. La ampliación local de la auditoría permite mover fotos antes/después y confirmar el descarte de cambios; las subidas que no se guarden permanecen en S3.

Sesiones JWT de una hora en memoria del navegador, issuer/audience de GMP, Argon2, bloqueo durante 15 minutos tras cinco fallos y revocación al restablecer contraseña.

## Alojamiento

GMP está publicado en dos proyectos de Vercel conectados con Neon:

| Proyecto       | URL pública                    | Carpeta y runtime                                  |
| -------------- | ------------------------------ | -------------------------------------------------- |
| `gmp-frontend` | https://www.gmp.uy             | `frontend/`, Vite                                  |
| `gmp-backend`  | https://gmp-backend.vercel.app | `backend/`, FastAPI con Python 3.13, región `cle1` |

En producción, el frontend tiene `VITE_CATALOG_SOURCE=api` y `VITE_API_URL=https://gmp-backend.vercel.app`. El backend autoriza el origen configurado `https://gmp-frontend-omega.vercel.app` y el dominio público `https://www.gmp.uy`. El dominio `gmp.uy` redirige a `www.gmp.uy`. El 01/12/2026 se comprobó desde este último que una ficha abre y su API responde 200. Las credenciales de PostgreSQL y S3 y la clave administrativa son secretos exclusivos de `gmp-backend`; no se copiaron al frontend ni a los entornos de preview. `DATABASE_URL_UNPOOLED` permanece local para migraciones, que no se ejecutan al desplegar. No se usa SQLite ni filesystem efímero para guardar datos de producción.

La vinculación local de ambos proyectos se guarda en `.vercel/repo.json`, ignorado por Git. Para volver a vincular este repositorio y construir despliegues de producción sin asignar aún sus dominios:

```powershell
vercel link --repo --yes --scope joaco1509-6480s-projects
vercel deploy --cwd backend --prod --skip-domain --yes --scope joaco1509-6480s-projects
vercel deploy --cwd frontend --prod --skip-domain --yes --scope joaco1509-6480s-projects
```

Verificar las URLs devueltas con `vercel curl` y promover los builds probados con `vercel promote <URL>`, primero backend y luego frontend. Cambiar variables en Vercel requiere un nuevo despliegue; las variables `VITE_*` se incorporan al compilar. `backend/.python-version` fija Python 3.13 y `backend/vercel.json` sitúa la función junto a los datos de Neon. Las protecciones de los despliegues de prueba se conservan; las URLs públicas de producción funcionan sin login de Vercel.

La API limita las subidas a 4 MB, JPEG/PNG/WebP reales y 20 megapíxeles antes de decodificar. `frontend/vercel.json` limita el rewrite SPA a `/admin`, añade exclusión mediante `X-Robots-Tag` y evita cachear el panel. Comprobados en Vercel: `/admin` responde 200 con noindex/no-store, las rutas inexistentes y OpenAPI devuelven 404, y el acceso administrativo sin credenciales devuelve 401. No se publica canonical ni sitemap de un dominio sin configurar. No se usaron servicios, datos ni credenciales del proyecto de referencia.

WhatsApp, teléfono y correo abren la aplicación correspondiente; no envían mensajes automáticamente. Lora se usa en títulos, Manrope en la marca y DM Sans en el texto y los controles; se cargan desde Google Fonts con alternativas del sistema.

## Identidad e Instagram

El perfil oficial es [@gonzalomartinezpropiedades](https://www.instagram.com/gonzalomartinezpropiedades/), indicado por el usuario y revisado públicamente el 26/11/2026. La web toma como referencia su monograma naranja sobre verde profundo y su fotografía natural de viviendas y barrios. El encabezado público usa una firma tipográfica en Lora. El monograma del perfil se utiliza en el pie y el favicon. La portada y la sección de propietarios muestran fotografías reales publicadas por GMP.

El menú, contacto y pie enlazan al perfil. Una sección propia muestra tres publicaciones enlazadas a sus originales. Es una selección estática del 26/11/2026, sin sincronización automática ni scripts o cookies de Instagram incorporados a la web. Los archivos originales están en `frontend/public/images/instagram/` y sus enlaces de fuente y fecha en `frontend/src/data/instagram.json`. El inventario de nueve propiedades y sus 45 fotos en Neon conserva sus fuentes y datos originales; las imágenes de identidad se mantienen separadas del catálogo.

El rediseño visual conserva el monograma, las fotos propias y el acento naranja de GMP. La portada combina verde profundo y fotografía; los títulos serif, los fondos claros y los espacios más amplios organizan el catálogo. Las tarjetas tienen fotografías más grandes y alturas consistentes para sus títulos. Propietarios usa una superficie verde profunda; presentación e Instagram comparten el fondo claro. El sistema de color mantiene referencias de [Material Design](https://m3.material.io/styles/color/the-color-system/), [Adobe sobre contraste y jerarquía](https://www.adobe.com/uk/creativecloud/design/discover/color-contrast.html) y [W3C sobre contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html):

| Función                | Color                 | Aplicación                                  |
| ---------------------- | --------------------- | ------------------------------------------- |
| Fondo general          | Blanco frío `#f5f7f6` | Fondo continuo y cabecera                   |
| Superficies de lectura | Blanco `#ffffff`      | Propiedades, buscador y formularios         |
| Agrupación             | Verde claro `#edf2ef` | Contacto                                    |
| Marca y cierre         | `#164c3b` / `#103e30` | Acciones, portada, propietarios y pie       |
| Texto secundario       | `#58675f`             | Ubicación, características y descripciones  |
| Acento de marca        | Naranja `#ff641c`     | Indicador de operación y detalles puntuales |

Los colores están definidos como variables en `frontend/src/style.css`. La revisión local del rediseño midió 147 fragmentos de texto sobre fondos CSS sólidos, con contraste mínimo de 5,26:1; esa medición no incluye el texto sobre fotografías y degradados, revisado visualmente. Los controles de búsqueda se adaptan a pantallas móviles.

El rediseño está publicado en https://gmp-frontend-omega.vercel.app. Se compiló en el despliegue `dpl_3d8waF8bLasgcnYDEd7nhP6JmtvD`, se compararon los estilos con el build local probado y se promovió esa misma compilación, con estado `READY`. Playwright comprobó en la dirección pública las nueve propiedades desde la API de producción (respuesta 200), imágenes cargadas, filtros combinados, alquileres, terrenos, orden, menú móvil, galería, Escape y retorno del foco. Se revisaron 360, 390, 768 y 1440 px, sin overflow y con controles de al menos 44 px. La consola del navegador no registró errores ni advertencias; la consulta de errores de ejecución del nuevo despliegue devolvió cero registros. Pasaron previamente `npm run check` (11 tests y build), Ruff y los 20 tests backend con 97,67 % de cobertura. Las capturas de revisión están en `output/playwright/premium-*.png`, incluida `premium-published.png`. Esta publicación solo actualizó el frontend.

## Verificación

Auditoría local: `npm run check` con 22 tests frontend, Ruff y 30 tests backend (97,80 % de cobertura). Axe sin incidencias automáticas finales en la página pública y el editor; contraste sobre fotografía pendiente de valoración manual. Playwright revisó 360, 390, 768, 1024, 1440 y 1920 px y los nuevos flujos con datos en memoria. Lighthouse móvil del mismo build local pasó de Performance 74 a 90, LCP 16,45 a 3,63 s y CLS a 0; son mediciones de laboratorio, con LCP aún por encima del objetivo de 2,5 s. Los reportes y límites de verificación están detallados en [AUDIT.md](AUDIT.md).

Publicación del panel completada el 27/11/2026: API `dpl_B2VGFjyr1r939oPzdU9DUx9uJ1PT` y frontend `dpl_7adMqM7qoz25zHSN4B4yrUZDXre4`, ambos `READY`, comprobados antes de promoverlos a sus dominios públicos. El JavaScript público coincide por SHA-256 con el build verificado. Se comprobaron el catálogo de producción (200), nueve propiedades y 46 fotos con los mismos datos antes y después del despliegue, CORS para DELETE desde el frontend (200), rechazo de acceso administrativo anónimo (401) y la página de acceso al panel. La nueva ruta DELETE también rechazó un intento sin credenciales con un identificador inexistente (401). Sin errores de consola ni registros de error de ejecución en la consulta posterior de ambos despliegues. Las operaciones de carga y borrado se probaron únicamente en el entorno aislado; no se hicieron cambios de prueba en el inventario real.

La ampliación de administración del 27/11/2026 se publicó en Vercel: borrado de propiedades con confirmación, carga múltiple, elección de portada y eliminación de fotos de la galería al guardar. Pasaron `npm run check` (16 tests frontend y build), Ruff y 25 tests backend con 97,76 % de cobertura. La prueba de navegador utilizó únicamente SQLite y almacenamiento de imágenes en memoria: login, carga de dos fotos, guardado, cambio y eliminación de portada, eliminación de otra foto, cancelación y confirmación del borrado de una ficha ficticia y galería pública actualizada. En 360, 390, 768 y 1440 px se comprobaron ausencia de overflow, botones de al menos 44 px, Escape y retorno del foco; sin errores de consola. Capturas en `output/playwright/admin-delete-*.png`, `admin-gallery-*.png` y `admin-gallery-saved.png`. No se modificó el inventario de Neon ni el snapshot.

El 27/11/2026 se sustituyó la fotografía de la casa del banner por `frontend/public/images/rambla.png`, proporcionada por el usuario. El despliegue `dpl_FxNVsKHyCja6yDHHTUm5HjuisWKs` quedó `READY` y se promovió a https://gmp-frontend-omega.vercel.app después de comprobar el HTML, la referencia a la rambla en el JavaScript y la imagen idéntica por SHA-256. Pasaron los 11 tests frontend y el build; la revisión local de 360, 390, 768 y 1440 px no mostró overflow. En la URL pública se verificaron la imagen cargada, el catálogo desde la API de producción (200) y ausencia de overflow y errores de consola en escritorio.

El ajuste posterior de la portada a todo el ancho se publicó en el despliegue `dpl_4hA7qsiEd6v4ShYanohEZW5CgyUH`. El banner llega a ambos bordes, sin esquinas redondeadas, en 360, 390, 768, 1440 y 1920 px; Playwright confirmó esas medidas y ausencia de overflow y de errores de consola en la dirección pública. Pasó `npm run check` (11 tests y build). Capturas en `output/playwright/fullwidth-390.png` y `fullwidth-1440.png`.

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

Validado el 26/11/2026 primero en una rama temporal y luego en `production`: nueve fichas, 45 fotos idénticas por SHA-256 y bucket privado con respuesta anónima 403. La rama temporal se eliminó. Pasaron `npm run check` (11 tests frontend y build), 20 tests backend con 97,67 % de cobertura de `backend.app`, Ruff y ambas auditorías sin vulnerabilidades conocidas. Los tests muestran una advertencia de deprecación de Starlette sobre httpx, sin fallos.

Los dos despliegues de Vercel quedaron `READY` y se probaron antes de asignarlos a sus dominios públicos. La verificación contra `https://gmp-backend.vercel.app` confirmó las nueve fichas y 45/45 fotos idénticas; el acceso administrativo sin credenciales devuelve 401. Playwright comprobó desde el frontend público la petición real al backend, las fotos de S3, los filtros, la galería, Escape, retorno de foco y controles de 44 px en 360, 390, 768 y 1440 px, sin overflow ni errores de página. La consulta de errores de ejecución de ambos despliegues devolvió cero registros. El login de la cuenta administrativa y la consulta privada de las nueve propiedades devolvieron 200, con sesión de una hora.

Para repetir la comprobación pública:

```powershell
.venv/Scripts/python -m backend.verify_neon --base-url https://gmp-backend.vercel.app
```

### Administración separada

`frontend_admin/` es un workspace Vite independiente, usa el mismo backend y reutiliza componentes y estilos de `frontend/src/`. Para desarrollar, ejecutar `npm run dev:backend`, `npm run dev` y `npm run dev:admin`; el sitio público corre en `127.0.0.1:5175` y el panel en `127.0.0.1:5176`. El enlace del panel vuelve a `https://www.gmp.uy`; `VITE_PUBLIC_SITE_URL` permite cambiar ese destino al construir. En producción el administrador usa `https://gmp-backend.vercel.app` por defecto; `VITE_API_URL` puede especificar otra API.

El proyecto Vercel `gmp-frontend-admin` tiene raíz `frontend_admin`, incluye los archivos compartidos fuera de la raíz y usa Node 24. El backend permite explícitamente los orígenes `https://admin.gmp.uy` y `https://gmp-frontend-admin.vercel.app`. El panel está publicado en esta última dirección; falta crear en el proveedor DNS autoritativo de `gmp.uy` el registro CNAME que Vercel indique para `admin.gmp.uy` y verificar su resolución. La separación del panel se comprobó con las pruebas automatizadas y un acceso sin credenciales válidas; falta verificar el inicio de sesión real cuando el titular lo utilice.

### Rama de prueba local para barrios

La API local puede usar una rama de Neon mediante `.env.local-branch`, ignorado por Git. `npm run dev:backend` prioriza ese archivo para la base de datos y mantiene el resto de la configuración del servidor. La rama `prueba-barrios-local` tiene aplicadas las migraciones hasta la 005 y 22 ubicaciones iniciales; es una copia de los datos existentes, aislada de los cambios posteriores de producción. Mientras está configurada, la carga de fotos se deshabilita para evitar escrituras en el almacenamiento de producción; las fotos existentes siguen disponibles. Quitar ese archivo desactiva la configuración de prueba en el próximo inicio. Producción también tiene aplicada la migración 005.
