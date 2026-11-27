# Funcionalidades de GMP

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

Pendiente: configurar un dominio comercial si se desea y revisar disponibilidad y textos comerciales. El panel todavía no reordena libremente las fotos. No incluye reservas, formularios con envío automático ni sincronización con portales o el sitio antiguo.
