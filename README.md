# Catálogo tienda online · COD México

Sitio estático para catálogo con **pago contra entrega (COD)** y cierre por **WhatsApp**, publicado en GitHub Pages.

## Estado actual

- **Fase 0 · Estructura:** completada. Plantillas originales y landing anterior resguardadas en `respaldo/` (no se publica).
- **Fase 1 · Home pública:** completada. `index.html` en español (`es-MX`), catálogo dinámico desde `data/productos.json`, diseño propio y Bootstrap 5.3 local (sin CDN).
- **Fase 2 · Panel admin:** completada. `admin/` estático con CRUD de productos, imágenes WebP y configuración. En local guarda directo en el proyecto; en GitHub Pages publica con un PAT fine-grained usando la Git Data API.
- **Fase 3 · Detalle, carrito y checkout COD:** completada. `producto.html` muestra la ficha del producto, carrito persistente con vista previa lateral y formulario COD validado que cierra el pedido por WhatsApp.
- **Fase 4 · QA y migración a GitHub:** completada. QA local (pruebas negativas, accesibilidad básica y simulación de publicación en subruta), SEO y publicación en `https://hroot1999.github.io/mi-tienda/` con el workflow de Pages activo. Pendiente la prueba en vivo del PAT con el panel.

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

## Tienda: detalle, carrito y checkout COD

- **Detalle:** `producto.html?slug=<slug>` carga `data/config.json` y `data/productos.json`, muestra galería con miniaturas (si hay varias imágenes), etiquetas, presentaciones con precio propio, cantidad (1 a 99) y descripción. Si el slug no existe muestra un estado "no encontrado" con enlaces al catálogo y a WhatsApp.
- **Tarjetas de la home:** imagen, título y botón «Ver producto» llevan al detalle; el botón de icono abre WhatsApp con el mensaje del producto.
- **Carrito:** se guarda en `localStorage` bajo `tc_carrito_v1` solo como `{ slug, presentacionId, cantidad }` (máximo 30 líneas y 99 unidades por línea). Los nombres, precios e importes siempre se resuelven contra `data/productos.json`; si un producto o presentación desaparece, la línea se poda. La vista previa lateral (offcanvas) permite cambiar cantidades, quitar líneas, vaciar y continuar al formulario. El botón «Carrito» de la navegación de la home enlaza a `producto.html?carrito=1`, que abre la vista previa.
- **Checkout COD:** formulario en la misma página con nombre completo, teléfono mexicano de 10 dígitos (acepta `+52` o `52`), código postal de 5 dígitos, estado (32 entidades), ciudad o municipio, colonia opcional, calle y número, y referencias. Validación en vivo y al enviar; los errores se anuncian por campo y con un resumen general.
- **Envío:** al validar, el pedido se arma como mensaje de texto y se abre `https://wa.me/525630795302?text=...` en pestaña nueva con `noopener noreferrer`; el carrito se vacía, se limpia el formulario y queda un panel de éxito con enlace para reabrir WhatsApp. El costo de envío no se inventa: se indica que se confirma por WhatsApp según el código postal.

## SEO y metadatos sociales

- `index.html` y `producto.html` incluyen `title`, `description`, `robots`, `canonical`, Open Graph (`og:*`) y Twitter Card con una imagen de portada 1200×630 en `assets/img/og-portada.png`.
- En la home, el título y la descripción sociales siguen `data/config.json` (`seo.titulo` y `seo.descripcion`).
- En el detalle, `producto.js` actualiza al cargar el producto `title`, `description`, `canonical`, `og:url`, `og:title`/`og:description`, `og:image` (URL absoluta de la primera imagen) y sus equivalentes de Twitter. Los estados de error o "producto no encontrado" se marcan con `noindex, follow` y quedan fuera de `index`.
- Los `canonical`, `og:url` y `og:image` estáticos usan la URL prevista de Pages (`https://hroot1999.github.io/mi-tienda/`). Si cambias de repositorio, usuario o dominio propio, actualiza esas etiquetas en `index.html` y `producto.html`.
- `robots.txt` permite la tienda y excluye `/admin/`. (En un proyecto de GitHub Pages los buscadores leen el `robots.txt` del dominio raíz; el panel además lleva `noindex, nofollow` en su propia página).

## Panel de administración

- **En local:** `http://localhost:4173/admin/` (con `npm run serve` activo). El servidor detecta el modo local y ofrece una API de desarrollo (`/api/admin/*`) que escribe en `productos/`, `data/config.json` y regenera `data/productos.json`. Esa API **no se publica** en Pages.
- **En GitHub Pages:** `https://hroot1999.github.io/mi-tienda/admin/`. Al no existir la API local, el panel pide un **token fine-grained de GitHub** y trabaja contra `hroot1999/mi-tienda` (rama `main`).

Qué permite:

- **Productos:** crear, editar y eliminar. El slug se genera desde el nombre y no cambia al editar. Precios por presentación en MXN, precio anterior opcional, etiquetas, orden, activo y destacado.
- **Imágenes:** hasta 6 por producto; las nuevas se redimensionan a 1200 px y se convierten a WebP en el navegador (máximo 2 MB). Las existentes se muestran con vista previa y se pueden quitar.
- **Configuración:** nombre de la tienda, WhatsApp de pedidos (10 dígitos MX o 52 + 10), mensaje inicial, horario, envíos, pago, pie, hero y SEO.
- **Validación:** el formulario replica las reglas de `scripts/lib/catalogo.mjs` (estructura, precios, imágenes, WhatsApp y lint editorial). El servidor local y GitHub Actions vuelven a validar siempre.

### Token fine-grained (solo modo GitHub Pages)

1. GitHub → **Settings → Developer settings → Personal access tokens → Fine-grained tokens** → *Generate new token*.
2. **Repository access:** *Only select repositories* → `hroot1999/mi-tienda`.
3. **Permissions → Repository permissions:** *Contents: Read and write* (Metadata de lectura se activa solo). No requiere otros permisos.
4. Pega el token en el panel. Se guarda **solo en `sessionStorage`** de esa pestaña, se borra al cerrar sesión o la pestaña y nunca se guarda en archivos del proyecto. No lo compartas ni lo subas al repositorio.

Cada guardado en modo GitHub crea un commit atómico (blobs → árbol → commit → actualización de la rama) y reintenta si la rama cambió. La tienda publicada se actualiza cuando termina la Action de Pages (≈ 1 minuto).

### Seguridad del panel

- `admin/index.html` tiene `noindex, nofollow` y una CSP que solo permite scripts/estilos propios y conexión a `self` y `https://api.github.com`.
- La tienda no enlaza al panel.
- En modo local, la API de desarrollo solo escucha en `127.0.0.1` y rechaza solicitudes de escritura con `Origin` externo o sin `Content-Type: application/json`.
- Todos los datos dinámicos se pintan con `textContent` y nodos DOM, nunca con `innerHTML`.

## Estructura

```text
.
├─ index.html                  # Home pública
├─ producto.html               # Detalle, carrito lateral y checkout COD
├─ robots.txt                  # Rastreo: tienda permitida, /admin/ excluido
├─ admin/index.html            # Panel de administración (noindex, CSP)
├─ assets/
│  ├─ css/styles.css           # Estilos de la tienda
│  ├─ css/admin.css            # Estilos del panel
│  ├─ js/                      # formato.js, whatsapp.js, tienda.js, carrito.js, checkout.js, tarjeta-producto.js, catalogo.js, producto.js
│  ├─ js/admin/                # app.js, api.js, validacion.js, imagenes.js, config.js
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
│  ├─ serve.mjs                # Servidor de desarrollo + API local del panel
│  └─ lib/
│     ├─ catalogo.mjs          # Reglas de validación y construcción
│     └─ admin-local.mjs       # API local del panel (solo desarrollo)
├─ .github/workflows/pages.yml # Valida, genera índice y publica Pages
├─ respaldo/                   # Landing anterior y plantillas originales (no se publica)
├─ docs/                       # Documentación adicional (se agrega por fase)
├─ AGENTS.MD · MEMORIA.MD
```

La Action publica únicamente `index.html`, `producto.html`, `robots.txt`, `.nojekyll`, `admin/`, `assets/`, `data/` y `productos/`. `respaldo/`, `scripts/`, `docs/` y `node_modules/` nunca llegan a Pages.

## Datos

- **Configuración:** `data/config.json` (nombre de tienda, WhatsApp, mensajes, hero, SEO, pie). El WhatsApp inicial es `525630795302`.
- **Producto:** `productos/<slug>/producto.json`. El `slug` debe coincidir con la carpeta y usar minúsculas, números y guiones.
- **Precios:** se definen por presentación en `presentaciones[]` (`precio` entero en MXN). La home muestra el precio más bajo y, si hay varias presentaciones, antepone "Desde".
- **Validaciones:** estructura, tipos, imágenes existentes, pesos máximos (2 MB raster / 512 KB SVG), WhatsApp mexicano y lint editorial que bloquea promesas médicas o regulatorias (cura, garantiza, medicinal, tratamiento, etc.).
- **Edición editorial:** todos los textos del catálogo se insertan con `textContent`, nunca con `innerHTML`.

## Publicación en GitHub

- **Repositorio:** `https://github.com/hroot1999/mi-tienda` (rama `main`).
- **Remoto:** `git remote add origin https://github.com/hroot1999/mi-tienda.git` (si ya existe, `git remote set-url origin ...`) y `git push -u origin main`.
- **Pages:** en **Settings → Pages → Build and deployment**, elegir **GitHub Actions** como origen.
- Cada push a `main` ejecuta `npm ci`, valida, genera `data/productos.json`, arma `_site/` (incluido `admin/`) y despliega.
- Con Pages activo, la tienda queda en `https://hroot1999.github.io/mi-tienda/` y el panel en `https://hroot1999.github.io/mi-tienda/admin/`; el panel usa el PAT fine-grained con permiso **Contents: Read & Write** solo sobre ese repositorio.

## Convenciones

- Español neutro/MX en la interfaz.
- Rutas relativas limpias (`assets/...`, `data/...`, `productos/...`) para funcionar en cualquier subruta de Pages.
- No inventar precios, stock ni promesas de resultados.
- No enlazar `admin/` desde la tienda y mantenerlo con `noindex`.
