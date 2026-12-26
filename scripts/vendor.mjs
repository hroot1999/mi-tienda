#!/usr/bin/env node
/**
 * Copia Bootstrap 5 y Bootstrap Icons desde node_modules a assets/vendor
 * para que el sitio publicado no dependa de ningún CDN.
 *
 * Uso: npm run vendor
 */
import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const origen = (paquete, archivo) => resolve(raiz, "node_modules", paquete, archivo);
const destino = (archivo) => resolve(raiz, "assets", "vendor", archivo);

const copias = [
  [origen("bootstrap", "dist/css/bootstrap.min.css"), destino("bootstrap/bootstrap.min.css")],
  [origen("bootstrap", "dist/js/bootstrap.bundle.min.js"), destino("bootstrap/bootstrap.bundle.min.js")],
  [origen("bootstrap-icons", "font/bootstrap-icons.min.css"), destino("bootstrap-icons/bootstrap-icons.min.css")],
  [
    origen("bootstrap-icons", "font/fonts/bootstrap-icons.woff2"),
    destino("bootstrap-icons/fonts/bootstrap-icons.woff2"),
  ],
  [
    origen("bootstrap-icons", "font/fonts/bootstrap-icons.woff"),
    destino("bootstrap-icons/fonts/bootstrap-icons.woff"),
  ],
  [origen("bootstrap", "LICENSE"), destino("bootstrap/LICENSE")],
  [origen("bootstrap-icons", "LICENSE"), destino("bootstrap-icons/LICENSE")],
];

await rm(resolve(raiz, "assets", "vendor"), { recursive: true, force: true });

for (const [desde, hacia] of copias) {
  await mkdir(dirname(hacia), { recursive: true });
  await cp(desde, hacia);
  console.log(`copiado: ${hacia.replace(raiz + "\\", "").replace(raiz + "/", "")}`);
}
