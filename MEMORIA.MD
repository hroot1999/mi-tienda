# MEMORIA.md — Estado del proyecto (Límite: 200 líneas)

## Metadatos de memoria
- Última actualización: 2026-12-26
- Presupuesto de líneas: <= 200 (si llega a ~185-200, pedir compactación antes de escribir)
- Fase activa: Fase 2 — Panel admin (Fase 0 y Fase 1 completadas)

## Contexto y fuentes
- Repo GitHub: `hroot1999/catalogo-tienda-online` (catálogo estático; aún sin remoto)
- Repo local: `C:\Users\DELL\Downloads\droppi\page`, rama `main`; identidad local provisional `Desarrollo Local <local@localhost>`
- Git for Windows 2.56.1 instalado con winget; Node 26 / npm 11 / Python 3.14 disponibles
- Plantillas base: `respaldo/plantillas/homepage` y `respaldo/plantillas/item` (no se publican)
- Landing anterior: `respaldo/pasta-limpia-tenis-cod.html` (no se publica)
- Mercado y modelo: México · COD (`Dropi.mx`) · Cierre por WhatsApp (`wa.me`)
- Producto de prueba inicial: `productos/5x-tinte-jengibre-shampo-quitacanas/` · $150 MXN · imagen SVG de prueba; se reemplaza/elimina desde admin

## Decisiones vigentes
- Admin estático `admin/` + PAT fine-grained de GitHub en `sessionStorage` (Contents: Read & Write); sin backend.
- `data/productos.json` lo genera `npm run build` / GitHub Action; ignorado en Git. Pages se despliega con `.github/workflows/pages.yml`.
- Frontend con Bootstrap 5.3.9 + Bootstrap Icons 1.13.2 locales en `assets/vendor/` (vía `npm run vendor`) y CSS propio; sin CDN. CSP meta restrictiva en `index.html`.
- WhatsApp inicial en `data/config.json`: `525630795302`; validado (10 dígitos MX o 52 + 10).
- Home lee `data/config.json` + `data/productos.json`; CTA por producto abre `wa.me` con mensaje codificado; grid y filtros dinámicos; estados vacío/error. `textContent` en todo dato dinámico.
- Todo se desarrolla en local; migración a GitHub al finalizar.

## Hecho (2026-12-26)
- [x] Fase 0: estructura, respaldo, `.gitignore`, `.gitattributes`, `.nojekyll`, README, workflow de Pages.
- [x] Fase 1: `index.html` es-MX, `assets/css/styles.css`, `assets/js/{formato,whatsapp,catalogo}.js`, `scripts/*`, `data/config.json`, producto de prueba.
- [x] Validado en local: `npm run validate`, `npm run build`; Chrome headless (1440 y 390 px) sin errores de consola, red ni overflow horizontal.
- [x] Commit de Fase 0 + Fase 1 en `main`.

## Pendientes / próximos pasos
- [ ] Fase 2: `admin/index.html` + `assets/js/admin/`: PAT en `sessionStorage`, CRUD de productos, imágenes WebP, edición de WhatsApp/config, vista previa y commit atómico con Git Data API; actualizar workflow para publicar `admin/`.
- [ ] Fase 3: `producto.html`, carrito `localStorage`, vista previa lateral, formulario COD validado (teléfono MX 10 dígitos, CP 5, dirección/referencias) -> WhatsApp.
- [ ] Fase 4: pruebas negativas, SEO, migración a GitHub (`git remote`, push, Pages Source = GitHub Actions).
- [ ] Antes de publicar: revisar identidad git local provisional.

## Bitácora breve
- 2026-12-26: Fase 0 + Fase 1 completadas; fijadas decisiones de admin con PAT, índice/Pages por Action, Bootstrap local y WhatsApp inicial.
- 2026-12-26: Definido rol experto, gobernanza de `AGENTS.md` y tope de 200 líneas en `MEMORIA.md`.
