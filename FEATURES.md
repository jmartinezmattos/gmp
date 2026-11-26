# Funcionalidades de GMP

- Inicio propio con búsqueda por zona y tipo, venta, alquiler y en pozo.
- Filtros combinados por barrio, dormitorios y baños; búsqueda tolerante a acentos; precios ordenados por moneda.
- Catálogo desde FastAPI y PostgreSQL de Neon: nueve propiedades reales, referencias y precios originales, fuentes y 45 fotos en el bucket privado `uploads`. Snapshot local solo por configuración explícita; los fallos de API muestran un error.
- Fichas con galería, miniaturas, características originales, superficies, diálogo nativo, Escape y retorno de foco.
- Consultas contextuales por WhatsApp, teléfonos, correo y oficinas GMP; los enlaces no envían mensajes automáticamente.
- Apartados de propietarios y terrenos con reinicio de filtros incompatibles.
- Administración privada: login, alta, edición, borradores, publicación y carga de fotos a S3. Conserva galerías y fuentes; la nueva foto se agrega a la galería y se usa como portada.
- Argon2, JWT de una hora, bloqueo de intentos, revocación por cambio de contraseña y validación de datos e imágenes. Sin usuarios ni claves predeterminadas.
- SQLAlchemy y psycopg 3, migraciones SQL versionadas con conexión directa y fotos relacionadas con propiedades mediante claves de objetos.
- Importación explícita y repetible del inventario real, sin duplicar ni sobrescribir fichas modificadas. Seed de demostración restringido a SQLite local.
- Verificador de PostgreSQL, API y los bytes de las 45 fotos, privacidad del bucket y ausencia de secretos en el build.

Pendiente para publicar: alojamiento y dominio, cuenta administrativa con contraseña propia y revisión de disponibilidad y textos comerciales. El panel todavía no elimina ni reordena fotos. No incluye reservas, formularios con envío automático ni sincronización con portales o el sitio antiguo.
