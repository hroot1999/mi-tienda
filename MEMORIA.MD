# MEMORIA.md — Estado del proyecto (Límite: 200 líneas)

## Metadatos de memoria
- Última actualización: 2026-12-26
- Presupuesto de líneas: <= 200 (si llega a ~185-200, pedir compactación antes de escribir)
- Fase activa: Fase 4 — QA, SEO y migración a GitHub completados; pendiente prueba en vivo del PAT (Fases 0, 1, 2 y 3 completadas)

## Contexto y fuentes
- Repo GitHub: `hroot1999/mi-tienda` con `origin` apuntando a `https://github.com/hroot1999/mi-tienda.git`; `main` publicado y Pages activo en `https://hroot1999.github.io/mi-tienda/`
- Repo local: `C:\Users\DELL\Downloads\droppi\page`, rama `main`; identidad local provisional `Desarrollo Local <local@localhost>`
- Git for Windows 2.56.1 instalado con winget; Node 26 / npm 11 / Python 3.14 disponibles
- Plantillas base: `respaldo/plantillas/homepage` y `respaldo/plantillas/item` (no se publican)
- Landing anterior: `respaldo/pasta-limpia-tenis-cod.html` (no se publica)
- Mercado y modelo: México · COD (`Dropi.mx`) · Cierre por WhatsApp (`wa.me`)
- Producto de prueba inicial: `productos/5x-tinte-jengibre-shampo-quitacanas/` · $150 MXN · imagen SVG de prueba; se reemplaza/elimina desde admin

## Decisiones vigentes
- Admin estático `admin/` + PAT fine-grained de GitHub en `sessionStorage` (Contents: Read & Write); sin backend en Pages.
- Admin detecta modo: en `localhost/127.0.0.1` usa API local de `npm run serve` (`scripts/lib/admin-local.mjs`); si no existe `/api/admin/estado`, usa `GitHubBackend` (`assets/js/admin/api.js`, owner `hroot1999`, repo `mi-tienda`, rama `main`).
- Publicación GitHub: commit atómico con Git Data API (blobs → tree con `sha:null` para bajas → commit → PATCH ref, reintenta hasta 3 veces si cambia la rama).
- API local solo escucha `127.0.0.1`, exige `Content-Type: application/json` y `Origin` local en POST; no se publica en Pages.
- `data/productos.json` lo genera `npm run build` / GitHub Action; ignorado en Git. Pages se despliega con `.github/workflows/pages.yml` (copia `admin/` y `producto.html` a `_site/`).
- Frontend con Bootstrap 5.3.9 + Bootstrap Icons 1.13.2 locales en `assets/vendor/` (vía `npm run vendor`) y CSS propio; sin CDN. CSP restrictiva en `index.html` y `admin/index.html` (`connect-src 'self' https://api.github.com`, `img-src 'self' data: blob:`).
- WhatsApp inicial en `data/config.json`: `525630795302`; validado (10 dígitos MX o 52 + 10; se normaliza a 52+10).
- Home lee `data/config.json` + `data/productos.json`; CTA por producto abre `wa.me` con mensaje codificado; grid y filtros dinámicos; estados vacío/error. `textContent` en todo dato dinámico.
- Imágenes del admin: canvas a WebP (lado mayor 1200 px, calidad 0.82→0.5, máx. 2 MB), máximo 6 por producto; previews vía data URL (local o blobs de GitHub).
- Carrito en `localStorage` clave `tc_carrito_v1`: solo `{slug, presentacionId, cantidad}` (máx. 30 líneas, 99 uds.); nombres/precios/importes se resuelven contra `data/productos.json` y se podan líneas inválidas. Carrito lateral offcanvas + checkout COD en `producto.html`; envío abre `wa.me` (`noopener noreferrer`), vacía carrito, limpia el formulario y muestra panel de éxito. Sin costo de envío inventado (se confirma por WhatsApp).
- `producto.html?slug=<slug>` muestra el detalle; `?carrito=1` sin slug usa el primer producto del índice para abrir el carrito desde la home. Tarjetas de la home enlazan al detalle y conservan botón de WhatsApp.
- SEO: `index.html` y `producto.html` con canonical/OG/Twitter absolutos a `https://hroot1999.github.io/mi-tienda/`; `assets/img/og-portada.png` (1200×630); `robots.txt` excluye `/admin/` y el workflow lo copia. El detalle actualiza por JS title/description/canonical/og:url/og:image (absoluta del producto); estados de error o no encontrado usan `noindex, follow`.
- Migración a GitHub completada (2026-12-26): `main` publicado en `hroot1999/mi-tienda`; Pages sirve `index.html`, `producto.html`, `admin/`, `assets/`, `data/`, `productos/`, `robots.txt` (no expone `respaldo/`, `scripts/`, `docs/` ni `MEMORIA.MD`).

## Hecho (2026-12-26)
- [x] Fase 0: estructura, respaldo, `.gitignore`, `.gitattributes`, `.nojekyll`, README, workflow de Pages.
- [x] Fase 1: `index.html` es-MX, `assets/css/styles.css`, `assets/js/{formato,whatsapp,catalogo}.js`, `scripts/*`, `data/config.json`, producto de prueba.
- [x] Fase 2: `admin/index.html`, `assets/css/admin.css`, `assets/js/admin/{config,validacion,imagenes,api,app}.js`, `scripts/lib/admin-local.mjs`; `serve.mjs` enruta `/api/admin/*`; workflow publica `admin/`; README actualizado.
- [x] Pruebas Fase 2: API local 23 comprobaciones OK (alta/edición/baja, rollback con claim médico, config, guards 415/403); UI local en Chrome headless (alta con WebP, eliminar, config, 1440 y 390 px, consola/red limpias); backend GitHub probado contra mock del API por CDP (login 401/OK, listar, editar, crear, eliminar, config, recarga con `sessionStorage`, logout).
- [x] Bug corregido: confirmar eliminación durante la animación de apertura del modal dejaba el modal abierto; ahora el botón se habilita en `shown.bs.modal`.
- [x] Fase 3: `producto.html`, `assets/js/{tienda,carrito,checkout,tarjeta-producto,producto}.js`, `catalogo.js` e `index.html` actualizados, CSS de detalle/carrito/checkout, workflow copia `producto.html`; README actualizado.
- [x] Pruebas Fase 3: unidad en Node 19/19 (carrito y checkout); Chrome headless 144/144 (detalle, galería, cantidades, carrito lateral, persistencia, validaciones, envío `wa.me`, éxito, `?carrito=1`, slugs inválidos, 1440 y 390 px, consola/red limpias); `probar-home.mjs` OK; `npm run check` OK.
- [x] Bug corregido: Bootstrap pisaba el ancho del offcanvas con `--bs-offcanvas-width` (400 px); fijado a 420 px.
- [x] Fase 4 local (2026-12-26): SEO/OG/Twitter/canonical, `og-portada.png`, `robots.txt`, metadatos dinámicos en detalle y `noindex` en errores; README actualizado.
- [x] Pruebas Fase 4 local: negativas y catálogo simulado 93/93 (multi-presentación, galería, relacionados, filtros, carrito obsoleto/corrupto, «99+», catálogo vacío, fallos 503 de JSON/config, WhatsApp inválido); simulación de Pages en subruta 19/19; 50 referencias revisadas sin roturas; regresión completa (unidad, admin API/UI/GitHub, home, producto 144/144, `npm run check`) OK.

## Pendientes / próximos pasos
- [x] Fase 4 migración (2026-12-26): `origin` configurado, `main` fusionado con el `README.md` inicial del remoto (sin `--force`) y publicado; workflow de Pages en verde; rutas públicas `/`, `/producto.html?slug=...`, `/data/productos.json`, `/data/config.json`, `/robots.txt`, `/admin/` y `/assets/img/og-portada.png` verificadas (HTTP 200).
- [ ] Identidad git local sigue siendo provisional (`Desarrollo Local <local@localhost>`); revisar antes de compartir el historial.
- [ ] Recomendado: probar el panel real en Pages (`/admin/`) con un PAT fine-grained de prueba (Contents: Read & Write sobre `hroot1999/mi-tienda`).

## Bitácora breve
- 2026-12-26: Fase 0 + Fase 1 completadas; fijadas decisiones de admin con PAT, índice/Pages por Action, Bootstrap local y WhatsApp inicial.
- 2026-12-26: Definido rol experto, gobernanza de `AGENTS.md` y tope de 200 líneas en `MEMORIA.md`.
- 2026-12-26: Fase 2 completada y probada en local y contra mock de GitHub; commit de cierre en `main`.
- 2026-12-26: Fase 3 completada y probada (unidad, Chrome headless escritorio/móvil); commit de cierre en `main`.
- 2026-12-26: Fase 4 completada: SEO y QA local; migración a `hroot1999/mi-tienda` con merge del README remoto, push de `main`, Pages desplegado y rutas públicas verificadas.
