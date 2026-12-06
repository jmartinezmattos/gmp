> Publicado: orden manual de propiedades desde el panel mediante arrastre o flechas, con guardado explícito y migración `005_property_order.sql`. El orden se aplica a la vista predeterminada del catálogo; las opciones por precio se mantienen. Se verificaron el catálogo público y el rechazo de acceso administrativo anónimo; queda pendiente comprobar el flujo con una sesión administrativa real.

> Publicado: administración de barrios por departamento y ciudad, y controles para elegir qué datos se muestran en la ubicación de una propiedad. La migración `003_neighborhoods.sql` incorporó 22 ubicaciones iniciales editables y conservó el texto de las propiedades existentes. El backend `dpl_4w5Q4RHEHJw8UjgtL574aBdTprTs` y el frontend `dpl_F58m7CdpsV4emz8xHhUwLbeaktT8` están publicados; la API y la portada responden correctamente. Los nombres iniciales de Montevideo se basan en la [Intendencia de Montevideo](https://montevideo.gub.uy/sites/default/files/biblioteca/2023cvmibarrio.pdf) y Villamonte en la [Intendencia de Canelones](https://www.imcanelones.gub.uy/sites/default/files/pagina_sitio/archivos_adjuntos/decreto_0024_16._articulado_0.pdf). Centro de La Paz se incluye como zona comercial orientativa.

# Funcionalidades de GMP

La dirección pública vigente es **https://www.gmp.uy**. El dominio se configura mediante `PUBLIC_SITE_URL` en producción para habilitar canonical, sitemap e indexación; las URLs de Vercel citadas en el historial corresponden a publicaciones anteriores.

Publicado: avisos de nuevas consultas mediante Resend, habilitados y configurables desde la sección Consultas del panel. La migración 004 está aplicada y se configuró un remitente de prueba; falta comprobar su entrega. La consulta se conserva si el correo falla; no hay reintento automático. Variables documentadas en el README.

SEO publicado en el frontend `dpl_2BfoRfUC9YBd6MboUvgy3ti7umkd`: títulos con localidad para fichas, título descriptivo para la portada, enlace al sitemap en `robots.txt` y canonical sin parámetros de seguimiento. Las búsquedas filtradas mantienen `noindex`; las fichas sin precio no publican una oferta con precio vacío. En el dominio público se verificaron la portada con `index, follow`, el canonical, `robots.txt` y el sitemap; la indexación efectiva depende de Google.

> Publicado: `frontend_admin/` es un proyecto independiente disponible en `https://gmp-frontend-admin.vercel.app`; el sitio público ya no incluye el acceso al panel. `admin.gmp.uy` está asignado en Vercel, pero falta configurar su DNS externo.

## Refinamiento visual local de la portada

El encabezado, el catálogo, los servicios, el contacto y el pie comparten la misma guía de alineación. La invitación a propietarios conserva la fotografía y una acción, con una altura de 286–293 px en los tamaños de escritorio revisados. Los cinco servicios se muestran en tarjetas, en una fila en escritorio y en una columna en celular, con una grilla adaptable en anchos intermedios.

Operación, tipo, búsqueda y botón comparten una fila cuando hay espacio. «Filtros» y «Ordenar» aparecen junto al conteo. El panel abre cerrado, indica cuántos filtros están activos y contiene el tipo de propiedad en móvil.

En local, el botón de la portada y los accesos para vender o alquilar desde el menú y las páginas de zona abren WhatsApp con un mensaje de consulta. Se retiró la página `/propietarios`.

La administración local conserva el acceso al sitio y los controles del panel. Las métricas visibles se concentran en consultas recibidas, estados y tiempos de atención. Los datos históricos de navegación siguen almacenados.

## Benchmark publicado · 27/11/2026

Publicado en https://gmp-frontend-omega.vercel.app: frontend `dpl_JDGXLiAJjBCUe3HdS6fquW68JAuc` y backend `dpl_2sESwAjce1J3c9qWmo2mXXVEMfHv`. Migración 002 aplicada después del ensayo de esquema y rollback; inventario real preservado por hashes (9 propiedades, 46 fotos asociadas). Pasaron 32 pruebas frontend, 64 backend y la revisión pública de 360/390/768/1440 px sin overflow, imágenes fallidas ni errores de JavaScript. Cobertura backend conjunta 96,86 %. Los despliegues citados más abajo son historial anterior.

Desde el 30/11/2026, el formulario de Contacto está activo en producción y guarda consultas en la bandeja de administración. WhatsApp y teléfono siguen disponibles. La automatización de la purga sigue pendiente.

- Buscador unificado junto al catálogo, navegación por comprar/alquilar/vender y filtros con etiqueta «Ubicación». Búsqueda por referencia comercial y estado compartible en URL.
- Retirado el apartado «Tierras para desarrollos» de ambos menús y su encabezado especial. Los terrenos existentes siguen disponibles en el catálogo general y su filtro por tipo. También se retiró Favoritos: menú, corazones, página y almacenamiento. Estos cambios están aplicados localmente, pendientes de publicación.
- Fichas públicas `/propiedades/<referencia>/<slug>` con HTML, metadatos y enlaces rastreables; vista rápida y galería ampliada conservadas. Disponibilidad, gastos comunes y datos geográficos opcionales; ningún dato desconocido se inventa. Compartir y ficha A4 mediante «Imprimir / Guardar PDF» del navegador.
- Landing `/propietarios`, consultas y solicitudes de visita persistentes, consentimiento, comprobante e idempotencia. Visitas sujetas a confirmación humana. Bandeja privada con estados y borrado; no se envían emails ni WhatsApp automáticamente.
- Páginas de localidad con inventario; barrios pendientes de datos y contenido reales. Canonical, sitemap y datos estructurados se habilitan únicamente con dominio HTTPS configurado y fuera de previews.
- Administración cargada por separado, altas como borrador, vista previa privada, estados comerciales y registro de acciones sin valores sensibles. Las vendidas/alquiladas salen del catálogo; las fotos sin referencia pública requieren autorización.
- Catálogo compacto, detalle separado, variantes WebP por tamaño sin sobrescribir originales y fuentes locales con licencias. Política de privacidad y preferencias retiradas de la interfaz local; recopilación de estadísticas de navegación y Web Vitals desactivada. Se conservan las métricas históricas y de consultas del panel.
- Límites de cuerpos y frecuencia compartidos en base de datos, credencial de integración separada de la firma JWT y mantenimiento por reporte. El inventario de objetos huérfanos nunca elimina archivos; la purga explícita elimina consultas y contadores vencidos.

Activación y límites de verificación en [IMPLEMENTACION.md](IMPLEMENTACION.md); cobertura del backlog al final de [BENCHMARK.md](BENCHMARK.md). No se implementó el comparador P3 condicionado a demanda, ni se inventaron coordenadas, vídeos, barrios, disponibilidad o una portada sustituta.

## Historial publicado

Mejora de filtros publicada: barrio, dormitorios y baños con etiquetas alineadas arriba en escritorio/tablet, campos de altura uniforme, barrio más ancho, iconos, flechas y estado seleccionado en verde. En móvil conservan una disposición compacta. Sin cambios en la lógica de búsqueda, valores ni persistencia en URL. Despliegue `dpl_7GXEByvgg2A17tH7L6YJWJZ2rwbN`, `READY`, promovido tras comparar los estilos con el build probado. Verificado en producción en seis resoluciones sin overflow, con controles de 44 px, filtros combinados y limpieza; consola sin errores y cero registros en la consulta de errores de ejecución. Axe local sin incidencias en el grupo; `npm run check` con 24 tests y build correctos. Solo se actualizó el frontend.

- Inicio propio con búsqueda por zona y tipo, venta y alquiler. La opción «En pozo» está retirada del frontend y del formulario administrativo; la API la conserva para una futura reactivación.
- Filtros combinados por barrio, dormitorios y baños; búsqueda tolerante a acentos; precios ordenados por moneda.
- Catálogo desde FastAPI y PostgreSQL de Neon: nueve propiedades reales, referencias y precios originales, fuentes y 45 fotos en el bucket privado `uploads`. Snapshot local solo por configuración explícita; los fallos de API muestran un error.
- Fichas con galería, miniaturas, características originales, superficies, diálogo nativo, Escape y retorno de foco.
- Consultas contextuales por WhatsApp, teléfonos, correo y oficinas GMP; los enlaces no envían mensajes automáticamente.
- Apartado de propietarios y acceso desde el menú al catálogo filtrado por terrenos, con reinicio de filtros incompatibles. Se retiró el bloque promocional «Terrenos y oportunidades».
- Administración privada: login, alta, edición, borradores, publicación y borrado con confirmación junto a «Editar». Carga de varias fotos juntas a S3, miniaturas, selección de portada y controles para quitar cada foto al guardar. Si se quita la portada, la siguiente foto ocupa su lugar. Hasta 100 fotos por propiedad, 4 MB por archivo y al menos una foto para guardar. Se conservan las fuentes y las fotos subidas correctamente si alguna falla. Eliminar fichas o quitar fotos elimina sus asociaciones, conservando los archivos de S3.
- Argon2, JWT de una hora, bloqueo de intentos, revocación por cambio de contraseña y validación de datos e imágenes. Sin usuarios ni claves predeterminadas.
- SQLAlchemy y psycopg 3, migraciones SQL versionadas con conexión directa y fotos relacionadas con propiedades mediante claves de objetos.
- Importación explícita y repetible del inventario real, sin duplicar ni sobrescribir fichas modificadas. Seed de demostración restringido a SQLite local.
- Verificador de PostgreSQL, API y los bytes de las 45 fotos, privacidad del bucket y ausencia de secretos en el build.
- Frontend publicado en https://gmp-frontend-omega.vercel.app y API en https://gmp-backend.vercel.app. Variables de producción separadas, CORS explícito, credenciales de Neon exclusivamente en el backend y FastAPI con Python 3.13 en `cle1`.
- Identidad visual basada en el Instagram oficial: verde profundo, acentos naranja, monograma del perfil y fotos reales de GMP en portada y propietarios. Enlaces al perfil desde menú, contacto y pie, y tres publicaciones con enlaces a sus originales. Selección estática importada el 26/11/2026, con fuentes registradas y sin integrar scripts ni un feed automático de Instagram.
- Rediseño visual de estilo más sobrio: títulos Lora, marca Manrope y texto DM Sans; portada con verde profundo y fotografía real, fondo blanco frío, buscador blanco, fotografías más grandes en el catálogo y títulos de tarjetas con alturas consistentes. Acciones verdes, acentos naranja y sección de propietarios en verde profundo. Instagram y presentación sobre fondo claro; contacto en verde suave.

Rediseño publicado en https://gmp-frontend-omega.vercel.app y verificado en la dirección pública en 360, 390, 768 y 1440 px, sin overflow y con controles de al menos 44 px. Comprobados catálogo desde API de producción (200), imágenes sin fallos, filtros combinados, alquileres, terrenos, orden, menú móvil, galería, Escape y retorno del foco. Contraste mínimo de 5,26:1 en 147 fragmentos de texto sobre fondos CSS sólidos; fotografías y degradados revisados visualmente. Pasaron previamente 11 tests frontend, build, Ruff y 20 tests backend (97,67 % de cobertura). Despliegue `dpl_3d8waF8bLasgcnYDEd7nhP6JmtvD` en estado `READY`, promovido después de verificar el build; cero errores en consola y en la consulta de errores de ejecución. Solo se actualizó el frontend.

Verificado en los dominios públicos: catálogo de nueve propiedades, 45 fotos idénticas a las originales, filtros, galería, Escape, foco y diseño sin overflow en 360, 390, 768 y 1440 px. Ambos despliegues quedaron `READY`, sin errores de ejecución en la consulta posterior a las pruebas.

Cuenta administrativa configurada con la contraseña indicada por el usuario, protegida con Argon2. Login público y consulta privada de propiedades verificados con respuesta 200. Las credenciales locales están excluidas de Git y de los despliegues.

La portada ocupa todo el ancho de pantalla, sin márgenes laterales ni esquinas redondeadas, también en móvil. Ajuste publicado en el despliegue `dpl_4hA7qsiEd6v4ShYanohEZW5CgyUH`; verificado en 360, 390, 768, 1440 y 1920 px, sin overflow. Pasó `npm run check`.

El banner usa `rambla.png`, proporcionada por el usuario, desde el 27/11/2026. Publicado en el despliegue `dpl_FxNVsKHyCja6yDHHTUm5HjuisWKs`, con estado `READY`. Build y 11 tests frontend correctos; revisión local sin overflow en 360, 390, 768 y 1440 px. Verificados en el dominio público la imagen cargada, el catálogo desde la API (200) y escritorio sin overflow ni errores de consola.

La ampliación del panel del 27/11/2026 está publicada en Vercel tras su verificación local. Pasaron `npm run check` (16 tests frontend y build), Ruff y 25 tests backend con 97,76 % de cobertura. Playwright verificó contra SQLite y almacenamiento en memoria el login, la carga múltiple, guardado y eliminación de fotos, cambio de portada, cancelación y borrado de una ficha ficticia, y la galería pública actualizada. Diálogos revisados en 360, 390, 768 y 1440 px, sin overflow, con botones de al menos 44 px, Escape y retorno de foco; sin errores de consola. No se alteró el inventario real.

Panel publicado el 27/11/2026: frontend `dpl_7adMqM7qoz25zHSN4B4yrUZDXre4` y API `dpl_B2VGFjyr1r939oPzdU9DUx9uJ1PT`, ambos `READY`. Comprobados el mismo build en el dominio público, catálogo intacto (nueve propiedades y 46 fotos), permisos administrativos y CORS para DELETE; sin errores de consola ni registros de error de ejecución en la consulta posterior. No se ejecutaron cargas ni borrados de prueba en producción.

Correcciones de auditoría publicadas: banner WebP responsivo y carga temprana de fuentes; filtros y fichas compartibles mediante URL validada; enlace directo en WhatsApp; cancelación de cargas obsoletas; aviso antes de descartar cambios; controles accesibles para ordenar fotos; fallback fotográfico y baños desconocidos bien indicados; nombres accesibles, landmarks y salto al contenido. La API limita bytes, dimensiones y formatos reales, y oculta OpenAPI en Vercel. Verificados en producción noindex/no-store para el panel, 404 para rutas inexistentes/OpenAPI y 401 para administración anónima. API `dpl_5wroB8mrxeKiCdTA5gsSgTWtcrg5`, frontend actual `dpl_7GXEByvgg2A17tH7L6YJWJZ2rwbN`, ambos `READY`.

«Ampliar foto» abre un visor a pantalla completa dentro del sitio, con flechas, miniaturas, contador y teclado (izquierda/derecha, Inicio/Fin). Escape y el cierre vuelven a la ficha con la foto elegida y el foco restaurado. Revisado en seis resoluciones localmente y en 360, 390, 768 y 1440 px en producción; sin overflow, con controles de 44 px y sin errores de consola. El frontend pasa 24 tests, lint, formato y build.

Ver [AUDIT.md](AUDIT.md): 22 tests frontend y 30 backend (97,80 %), Ruff y build; revisión en seis resoluciones y axe sin incidencias automáticas finales en inicio/editor. Lighthouse local comparable: Performance 74 → 90, LCP 16,45 → 3,63 s, CLS 0; sin datos de INP de campo. El contraste sobre imágenes requiere revisión manual. No hubo escrituras de prueba en producción ni nuevas dependencias del producto.

Pendiente para activar esta revisión: migración PostgreSQL ensayada, configuración de producción, responsable de consultas y purga, dominio comercial conectado, revisión de portadas y datos del inventario. Ver [IMPLEMENTACION.md](IMPLEMENTACION.md). No incluye reservas confirmadas automáticamente ni sincronización con portales o el sitio antiguo.
