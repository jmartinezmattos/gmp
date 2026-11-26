# Funcionalidades de GMP

- Inicio propio con búsqueda por zona y tipo, venta, alquiler y en pozo.
- Filtros combinados por barrio, dormitorios y baños; búsqueda tolerante a acentos; orden de precio agrupado por moneda para evitar comparar pesos con dólares.
- Catálogo responsive con nueve propiedades reales importadas de GMP, sin anuncios duplicados, precios originales y 45 fotografías locales. Ficha ampliada con galería, miniaturas, características originales, referencia, superficie edificada y terreno, diálogo accesible, Escape y devolución de foco.
- Consulta contextual por WhatsApp con referencia de propiedad. Teléfonos, correo y oficinas de GMP. Los enlaces requieren la aplicación correspondiente y no envían nada por sí solos.
- Apartados de venta/alquiler para propietarios, presentación de la inmobiliaria y terrenos, con reinicio de filtros incompatibles.
- Administración privada `/admin`: login, creación, edición, borradores, publicación y carga de una foto con S3 configurado. Sesión en memoria, vencimiento, bloqueo de intentos y revocación por cambio de contraseña.
- API con validaciones, contraseñas Argon2, PostgreSQL en producción y SQLite exclusivamente local.
- Catálogo hardcodeado en `frontend/src/data/properties.json`, sin conexión a Neon ni sincronización automática. Se puede activar la API en otra fase con `VITE_CATALOG_SOURCE=api`; el panel no modifica el JSON estático.

Pendiente para publicar: configurar alojamiento y revisar disponibilidad y textos comerciales. Para la fase con base de datos: configurar Neon, migrar el inventario y las galerías y crear la cuenta administrativa. No incluye reservas, formularios con envío automático ni sincronización con portales. El administrador de la API todavía admite una foto por propiedad.
