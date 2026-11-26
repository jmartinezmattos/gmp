# Funcionalidades de GMP

- Inicio propio con búsqueda por zona y tipo, venta, alquiler y en pozo.
- Filtros combinados por barrio, dormitorios y baños; búsqueda tolerante a acentos; orden de precio agrupado por moneda para evitar comparar pesos con dólares.
- Catálogo responsive con fotografías locales, precio y superficie; ficha ampliada con diálogo accesible, Escape y devolución de foco.
- Consulta contextual por WhatsApp con referencia de propiedad. Teléfonos, correo y oficinas de GMP. Los enlaces requieren la aplicación correspondiente y no envían nada por sí solos.
- Apartados de venta/alquiler para propietarios, presentación de la inmobiliaria y terrenos, con reinicio de filtros incompatibles.
- Administración privada `/admin`: login, creación, edición, borradores, publicación y carga de una foto con S3 configurado. Sesión en memoria, vencimiento, bloqueo de intentos y revocación por cambio de contraseña.
- API con validaciones, contraseñas Argon2, PostgreSQL en producción y SQLite exclusivamente local.
- Demostración explícita con seis propiedades ficticias. La conexión al catálogo real se activa con `VITE_DEMO_MODE=false`.

Pendiente para publicar: configurar infraestructura y variables propias, crear la cuenta administrativa, cargar inventario e imágenes autorizados y revisar textos comerciales. No incluye reservas, formularios con envío automático, múltiples fotos ni sincronización con portales.
