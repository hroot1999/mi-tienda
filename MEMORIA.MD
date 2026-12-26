# MEMORIA.md — Estado del proyecto (Límite: 200 líneas)

## Metadatos de memoria
- Última actualización: 2026-12-26
- Presupuesto de líneas: <= 200 (si llega a ~185-200, pedir compactación antes de escribir)
- Fase activa: Fase 3 — Detalle, carrito y checkout COD (Fases 0, 1 y 2 completadas)

## Contexto y fuentes
- Repo GitHub: `hroot1999/catalogo-tienda-online` (catálogo estático; aún sin remoto)
- Repo local: `C:\Users\DELL\Downloads\droppi\page`, rama `main`; identidad local provisional `Desarrollo Local <local@localhost>`
- Git for Windows 2.56.1 instalado con winget; Node 26 / npm 11 / Python 3.14 disponibles
- Plantillas base: `respaldo/plantillas/homepage` y `respaldo/plantillas/item` (no se publican)
- Landing anterior: `respaldo/pasta-limpia-tenis-cod.html` (no se publica)
- Mercado y modelo: México · COD (`Dropi.mx`) · Cierre por WhatsApp (`wa.me`)
- Producto de prueba inicial: `productos/5x-tinte-jengibre-shampo-quitacanas/` · $150 MXN · imagen SVG de prueba; se reemplaza/elimina desde admin

## Decisiones vigentes
- Admin estático `admin/` + PAT fine-grained de GitHub en `sessionStorage` (Contents: Read & Write); sin backend en Pages.
- Admin detecta modo: en `localhost/127.0.0.1` usa API local de `npm run serve` (`scripts/lib/admin-local.mjs`); si no existe `/api/admin/estado`, usa `GitHubBackend` (`assets/js/admin/api.js`, owner `hroot1999`, repo `catalogo-tienda-online`, rama `main`).
- Publicación GitHub: commit atómico con Git Data API (blobs → tree con `sha:null` para bajas → commit → PATCH ref, reintenta hasta 3 veces si cambia la rama).
- API local solo escucha `127.0.0.1`, exige `Content-Type: application/json` y `Origin` local en POST; no se publica en Pages.
- `data/productos.json` lo genera `npm run build` / GitHub Action; ignorado en Git. Pages se despliega con `.github/workflows/pages.yml` (copia `admin/` a `_site/`).
- Frontend con Bootstrap 5.3.9 + Bootstrap Icons 1.13.2 locales en `assets/vendor/` (vía `npm run vendor`) y CSS propio; sin CDN. CSP restrictiva en `index.html` y `admin/index.html` (`connect-src 'self' https://api.github.com`, `img-src 'self' data: blob:`).
- WhatsApp inicial en `data/config.json`: `525630795302`; validado (10 dígitos MX o 52 + 10; se normaliza a 52+10).
- Home lee `data/config.json` + `data/productos.json`; CTA por producto abre `wa.me` con mensaje codificado; grid y filtros dinámicos; estados vacío/error. `textContent` en todo dato dinámico.
- Imágenes del admin: canvas a WebP (lado mayor 1200 px, calidad 0.82→0.5, máx. 2 MB), máximo 6 por producto; previews vía data URL (local o blobs de GitHub).
- Todo se desarrolla en local; migración a GitHub al finalizar.

## Hecho (2026-12-26)
- [x] Fase 0: estructura, respaldo, `.gitignore`, `.gitattributes`, `.nojekyll`, README, workflow de Pages.
- [x] Fase 1: `index.html` es-MX, `assets/css/styles.css`, `assets/js/{formato,whatsapp,catalogo}.js`, `scripts/*`, `data/config.json`, producto de prueba.
- [x] Fase 2: `admin/index.html`, `assets/css/admin.css`, `assets/js/admin/{config,validacion,imagenes,api,app}.js`, `scripts/lib/admin-local.mjs`; `serve.mjs` enruta `/api/admin/*`; workflow publica `admin/`; README actualizado.
- [x] Pruebas Fase 2: API local 23 comprobaciones OK (alta/edición/baja, rollback con claim médico, config, guards 415/403); UI local en Chrome headless (alta con WebP, eliminar, config, 1440 y 390 px, consola/red limpias); backend GitHub probado contra mock del API por CDP (login 401/OK, listar, editar, crear, eliminar, config, recarga con `sessionStorage`, logout).
- [x] Bug corregido: confirmar eliminación durante la animación de apertura del modal dejaba el modal abierto; ahora el botón se habilita en `shown.bs.modal`.

## Pendientes / próximos pasos
- [ ] Fase 3: `producto.html`, carrito `localStorage`, vista previa lateral, formulario COD validado (teléfono MX 10 dígitos, CP 5, dirección/referencias) -> WhatsApp; enlazar tarjetas de la home al detalle.
- [ ] Fase 4: pruebas negativas, SEO, migración a GitHub (`git remote`, push, Pages Source = GitHub Actions) y prueba en vivo del PAT.
- [ ] Antes de publicar: revisar identidad git local provisional.
- [ ] Recomendado tras migrar: probar el panel real en Pages con un PAT fine-grained de prueba.

## Bitácora breve
- 2026-12-26: Fase 0 + Fase 1 completadas; fijadas decisiones de admin con PAT, índice/Pages por Action, Bootstrap local y WhatsApp inicial.
- 2026-12-26: Definido rol experto, gobernanza de `AGENTS.md` y tope de 200 líneas en `MEMORIA.md`.
- 2026-12-26: Fase 2 completada y probada en local y contra mock de GitHub; commit de cierre en `main`.
