#!/usr/bin/env node
/**
 * Servidor estático mínimo para desarrollo local.
 * Uso: npm run serve  (http://localhost:4173)
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { manejarApiAdminLocal } from "./lib/admin-local.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUERTO = Number(process.env.PORT) || 4173;

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const servidor = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://localhost:${PUERTO}`);

    if (url.pathname.startsWith("/api/admin/")) {
      await manejarApiAdminLocal(req, res, url);
      return;
    }

    let rutaRelativa = decodeURIComponent(url.pathname);
    if (rutaRelativa.endsWith("/")) rutaRelativa += "index.html";

    // Nunca exponer metadatos de Git ni dependencias en el servidor de desarrollo.
    if (
      rutaRelativa === "/.git" ||
      rutaRelativa.startsWith("/.git/") ||
      rutaRelativa.startsWith("/node_modules/") ||
      rutaRelativa === "/node_modules"
    ) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("No encontrado");
      return;
    }

    const ruta = normalize(join(RAIZ, rutaRelativa));
    if (ruta !== RAIZ && !ruta.startsWith(RAIZ + sep)) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Prohibido");
      return;
    }
    const info = await stat(ruta);
    if (info.isDirectory()) {
      res.writeHead(302, { Location: `${url.pathname.replace(/\/?$/, "/")}` });
      res.end();
      return;
    }
    const contenido = await readFile(ruta);
    res.writeHead(200, {
      "Content-Type": TIPOS[extname(ruta).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(contenido);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("No encontrado");
  }
});

servidor.listen(PUERTO, "127.0.0.1", () => {
  console.log(`Sitio local: http://localhost:${PUERTO}`);
});
