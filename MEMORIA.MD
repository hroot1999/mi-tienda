# MEMORIA.md — Estado del proyecto (Límite: 200 líneas)

## Metadatos de memoria
- Última actualización: 2026-12-26
- Presupuesto de líneas: <= 200 (si llega a ~185-200, pedir compactación antes de escribir)
- Fase activa: Fase 1 — Arquitectura escalable y adaptación de `shop-homepage`

## Contexto y fuentes
- Repo GitHub: `hroot1999/catalogo-tienda-online` (catálogo estático)
- Plantillas base: `startbootstrap-shop-homepage-gh-pages` (home) y `startbootstrap-shop-item-gh-pages` (detalle/item)
- Mercado y modelo: México · COD (`Dropi.mx`) · Cierre por WhatsApp (`wa.me`)
- Producto semilla (libreta): `5x-tinte-jengibre-shampo-quitacanas` · $150 MXN (pack 5 sobres x 30 g, sin amoníaco; sin claims médicos)

## Decisiones y pendientes
- [ ] Alta de productos: definir carpeta + script/Action vs panel `admin/`
- [ ] Home (`index.html`): español, hero "Compra segura · Paga al recibir", secciones por partes
- [ ] Detalle (`producto.html`): carrito en `localStorage`, vista previa lateral del pedido, formulario COD validado -> WhatsApp

## Bitácora breve
- 2026-12-26: Definido rol experto, gobernanza de `AGENTS.md` y tope de 200 líneas en `MEMORIA.md`.