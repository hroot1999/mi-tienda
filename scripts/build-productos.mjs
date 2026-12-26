#!/usr/bin/env node
/**
 * Valida el catálogo y genera data/productos.json con los productos activos.
 * Escritura atómica: archivo temporal + rename.
 */
import { mkdir, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { cargarCatalogo, construirIndice, RUTA_INDICE } from "./lib/catalogo.mjs";

const { productos, errores } = await cargarCatalogo();

if (errores.length > 0) {
  console.error(`\nNo se generó el índice: hay ${errores.length} error(es).\n`);
  for (const error of errores) console.error(`  - ${error}`);
  console.error("");
  process.exit(1);
}

const indice = construirIndice(productos);
const temporal = `${RUTA_INDICE}.tmp`;

await mkdir(dirname(RUTA_INDICE), { recursive: true });
await writeFile(temporal, `${JSON.stringify(indice, null, 2)}\n`, "utf8");
await rename(temporal, RUTA_INDICE);

const inactivos = productos.length - indice.total;
console.log(
  `Índice generado: ${indice.total} producto(s) activo(s)` +
    (inactivos > 0 ? ` (${inactivos} inactivo(s) omitido(s))` : "") +
    ".",
);
