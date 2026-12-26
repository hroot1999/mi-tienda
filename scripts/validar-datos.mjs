#!/usr/bin/env node
/**
 * Valida data/config.json y todos los productos/<slug>/producto.json.
 * Sale con código 1 si hay errores.
 */
import { cargarCatalogo } from "./lib/catalogo.mjs";

const { productos, errores } = await cargarCatalogo();

if (errores.length > 0) {
  console.error(`\nValidación con ${errores.length} error(es):\n`);
  for (const error of errores) console.error(`  - ${error}`);
  console.error("");
  process.exit(1);
}

console.log(`Validación OK: configuración y ${productos.length} producto(s) sin errores.`);
