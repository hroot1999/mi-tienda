# Catálogo tienda online · COD México

Sitio estático para catálogo con **pago contra entrega (COD)** y cierre por **WhatsApp**. Pensado para publicarse en GitHub Pages con un flujo local primero y migración a GitHub al final.

## Estado actual

- **Fase 0 · Estructura:** completada. Plantillas originales y landing anterior resguardadas en `respaldo/` (no se publica).
- **Fase 1 · Home pública:** completada. `index.html` en español (`es-MX`), catálogo dinámico desde `data/productos.json`, diseño propio y Bootstrap 5.3 local (sin CDN).
- **Fase 2 · Panel admin:** pendiente. Será estático (`admin/`) y publicará cambios con un PAT fine-grained de GitHub desde el navegador.
- **Fase 3 · Detalle, carrito y checkout COD:** pendiente.
- **Fase 4 · QA y migración a GitHub:** pendiente.

El catálogo incluye un **producto de prueba** (`productos/5x-tinte-jengibre-shampo-quitacanas/`) con imagen SVG de demostración. Se reemplazará o eliminará desde el panel cuando esté listo.

## Requisitos

- Node.js 20 o superior (probado con Node 26).
- Git for Windows (instalado en esta máquina; el repositorio local ya está inicializado en la rama `main`).

## Trabajo local

```powershell
npm install          # instala Bootstrap y Bootstrap Icons como dependencias de desarrollo
npm run vendor       # copia Bootstrap 5.3 e iconos a assets/vendor (ya versionado)
npm run check        # valida config + productos y genera data/productos.json
npm run serve        # servidor local en http://localhost:4173
```

`data/productos.json` es un archivo **generado** (ignorado por Git). Se crea con `npm run build`; GitHub Actions lo genera antes de publicar.

> El sitio usa módulos ES y `fetch`, por lo que debe verse desde `http://localhost:4173` y no abriendo `index.html` con doble clic.

## Estructura

```text
.
├─ index.html                  # Home pública
├─ assets/
│  ├─ css/styles.css           # Estilos propios
│  ├─ js/                      # formato.js, whatsapp.js, catalogo.js
│  ├─ img/favicon.svg
│  └─ vendor/                  # Bootstrap 5.3 + Bootstrap Icons (archivos locales)
├─ data/
│  ├─ config.json              # Configuración de la tienda (WhatsApp incluido)
│  └─ productos.json           # GENERADO: índice de productos activos
├─ productos/<slug>/
│  ├─ producto.json            # Fuente de verdad del producto
│  └─ imágenes (webp/jpg/png/svg)
├─ scripts/
│  ├─ build-productos.mjs      # Valida y genera el índice
│  ├─ validar-datos.mjs
│  ├─ vendor.mjs               # Copia Bootstrap local desde node_modules
│  ├─ serve.mjs                # Servidor de desarrollo
│  └─ lib/catalogo.mjs         # Reglas de validación y construcción
├─ .github/workflows/pages.yml # Valida, genera índice y publica Pages
├─ respaldo/                   # Landing anterior y plantillas originales (no se publica)
├─ docs/                       # Documentación adicional (se agrega por fase)
├─ AGENTS.MD · MEMORIA.MD
```

La Action publica únicamente `index.html`, `.nojekyll`, `assets/`, `data/` y `productos/`. `respaldo/`, `scripts/`, `docs/` y `node_modules/` nunca llegan a Pages.

## Datos

- **Configuración:** `data/config.json` (nombre de tienda, WhatsApp, mensajes, hero, SEO, pie). El WhatsApp inicial es `525630795302`.
- **Producto:** `productos/<slug>/producto.json`. El `slug` debe coincidir con la carpeta y usar minúsculas, números y guiones.
- **Precios:** se definen por presentación en `presentaciones[]` (`precio` entero en MXN). La home muestra el precio más bajo y, si hay varias presentaciones, antepone "Desde".
- **Validaciones:** estructura, tipos, imágenes existentes, pesos máximos (2 MB raster / 512 KB SVG), WhatsApp mexicano y lint editorial que bloquea promesas médicas o regulatorias (cura, garantiza, medicinal, tratamiento, etc.).
- **Edición editorial:** todos los textos del catálogo se insertan con `textContent`, nunca con `innerHTML`.

## Publicación en GitHub (cuando se decida migrar)

1. Crear el repositorio remoto `hroot1999/catalogo-tienda-online` (vacío) en GitHub.
2. `git remote add origin <url>` y `git push -u origin main`.
3. En **Settings → Pages → Build and deployment**, elegir **GitHub Actions**.
4. Cada push a `main` ejecuta `npm ci`, valida, genera `data/productos.json`, arma `_site/` y despliega.
5. Para el panel admin (Fase 2) se usará un PAT fine-grained con permiso **Contents: Read & Write** solo sobre ese repositorio.

## Convenciones

- Español neutro/MX en la interfaz.
- Rutas relativas limpias (`assets/...`, `data/...`, `productos/...`) para funcionar en cualquier subruta de Pages.
- No inventar precios, stock ni promesas de resultados.
- No enlazar `admin/` desde la tienda y mantenerlo con `noindex`.
