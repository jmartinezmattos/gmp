# GMP · Gonzalo Martínez Propiedades

Modernización del sitio de GMP basada en las prestaciones de `../real-state-web`, con identidad propia, React/Vite y FastAPI. Contactos y zonas verificados en el sitio original el 26 de noviembre de 2026. Las seis publicaciones y las fotografías son **ilustrativas**; no representan ofertas vigentes.

## Vista previa

Node 22.12+ y Python 3.13. Desde la raíz:

```powershell
npm install
npm run dev
```

Abrir http://127.0.0.1:5175. GMP usa los puertos 5175 y 8006 para convivir con el proyecto de referencia. El catálogo de demostración funciona sin base ni backend. El panel `/admin` siempre requiere una API real; no hay cuentas ni contraseñas predeterminadas.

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

Para conectar el catálogo con la API, copiar `frontend/.env.example` a `frontend/.env.local`, poner `VITE_DEMO_MODE=false` y reiniciar Vite. `VITE_API_URL` vacío utiliza el proxy local. Los ejemplos locales de frontend son independientes de las publicaciones del backend. Borrar/retirar los ejemplos antes de cargar inventario real.

El administrador crea y edita propiedades, elige moneda/operación/tipo y publica o guarda borradores. Las sesiones duran una hora y se conservan en memoria del navegador. Restablecer contraseña revoca sesiones anteriores. Cinco fallos bloquean la cuenta durante 15 minutos.

## Producción

No se han creado ni usado servicios de la inmobiliaria de referencia. Desplegar frontend Vite y backend FastAPI en servicios independientes. El backend admite PostgreSQL (`DATABASE_URL` con TLS) y almacenamiento S3 privado con las variables del ejemplo. La subida de fotos requiere ese almacenamiento; también se admiten URLs HTTPS. Cada propiedad tiene una foto. El límite API es 5 MB; en Vercel utilizar menos de 4 MB por su límite de petición. Nunca guardar datos en SQLite ni en el filesystem efímero de producción.

Configurar `VITE_DEMO_MODE=false`, `VITE_API_URL` del backend y `ALLOWED_ORIGINS` con el origen HTTPS exacto del frontend. Reconstruir después de cambiar variables. `frontend/vercel.json` incluye rutas SPA y cabeceras. No se ha desplegado ni se ha cambiado el dominio de GMP. Las rutas `/admin` están excluidas de robots; la autorización la aplica la API.

Los enlaces de WhatsApp, teléfono y correo abren el servicio correspondiente; no se envían mensajes automáticamente. No se simula recepción de consultas ni reservas de visitas. No se ha migrado el inventario original, cuyos precios y disponibilidad requieren revisión del agente.

## Verificación

```powershell
npm run check
npm run security:js
.venv/Scripts/python -m ruff check backend
.venv/Scripts/python -m ruff format --check backend
.venv/Scripts/python -m pytest --cov=backend.app --cov-report=term-missing
.venv/Scripts/python -m pip_audit -r backend/requirements.lock.txt --strict
```

Los tests de API usan SQLite aislado; el almacenamiento se simula. No demuestran conexión con PostgreSQL ni S3 reales. Imágenes ilustrativas de Unsplash descargadas en `frontend/public/images`. Las tipografías Sora y DM Sans se cargan de Google Fonts, con alternativas del sistema.
