/**
 * API local de administración (solo desarrollo, servida por scripts/serve.mjs).
 * Permite probar el panel admin sin GitHub: lee y escribe archivos del proyecto.
 * En producción (GitHub Pages) este archivo no se publica ni se sirve.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { promisify } from "node:util";
import {
  RAIZ,
  RUTA_CONFIG,
  RUTA_PRODUCTOS,
  validarConfig,
  validarProducto,
  VERSION_ESQUEMA,
} from "./catalogo.mjs";

const ejecutar = promisify(execFile);

const RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RE_IMAGEN = /^[a-z0-9][a-z0-9._-]*\.(webp|jpe?g|png|svg)$/i;
const RE_BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const MAX_CUERPO = 25 * 1024 * 1024;
const MAX_IMAGEN = 2 * 1024 * 1024;
const MAX_SVG = 512 * 1024;

const MIME = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

class ErrorHttp extends Error {
  constructor(status, mensaje, errores = undefined) {
    super(mensaje);
    this.status = status;
    this.errores = errores;
  }
}

function responderJson(res, status, payload) {
  const cuerpo = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(cuerpo);
}

/**
 * Solo acepta escrituras del propio panel: mismo origen local y JSON.
 * Así una página externa abierta en el navegador no puede modificar archivos
 * del proyecto aprovechando el servidor de desarrollo.
 */
function verificarSolicitudLocal(req) {
  const origen = req.headers.origin;
  if (origen !== undefined) {
    let permitido = false;
    try {
      const url = new URL(origen);
      permitido = url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    } catch {
      permitido = false;
    }
    if (!permitido) throw new ErrorHttp(403, "Origen no permitido.");
  }
  const tipo = String(req.headers["content-type"] ?? "").toLowerCase();
  if (!tipo.startsWith("application/json")) {
    throw new ErrorHttp(415, "Las solicitudes deben enviarse como application/json.");
  }
}

function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    const partes = [];
    let total = 0;
    req.on("data", (parte) => {
      total += parte.length;
      if (total > MAX_CUERPO) {
        reject(new ErrorHttp(413, "El contenido enviado es demasiado grande."));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => {
      try {
        const texto = Buffer.concat(partes).toString("utf8");
        resolve(texto ? JSON.parse(texto) : {});
      } catch {
        reject(new ErrorHttp(400, "El cuerpo de la solicitud no es JSON válido."));
      }
    });
    req.on("error", () => reject(new ErrorHttp(400, "No se pudo leer la solicitud.")));
  });
}

function mimeDeArchivo(nombre) {
  return MIME[extname(nombre).toLowerCase()] ?? "application/octet-stream";
}

async function leerConfig() {
  const texto = await readFile(RUTA_CONFIG, "utf8");
  return JSON.parse(texto.replace(/^\uFEFF/, ""));
}

async function cargarDatos() {
  const errores = [];
  let config = null;
  try {
    config = await leerConfig();
  } catch (error) {
    errores.push(`No se pudo leer data/config.json: ${error.message}`);
  }

  const productos = [];
  const imagenes = {};

  if (existsSync(RUTA_PRODUCTOS)) {
    const entradas = await readdir(RUTA_PRODUCTOS, { withFileTypes: true });
    for (const entrada of entradas.filter((e) => e.isDirectory() && !e.name.startsWith("."))) {
      const slug = entrada.name;
      const dir = join(RUTA_PRODUCTOS, slug);
      try {
        const producto = JSON.parse((await readFile(join(dir, "producto.json"), "utf8")).replace(/^\uFEFF/, ""));
        productos.push(producto);
      } catch (error) {
        errores.push(`productos/${slug}/producto.json: ${error.message}`);
      }

      const listaImagenes = [];
      try {
        for (const archivo of (await readdir(dir)).sort((a, b) => a.localeCompare(b, "es"))) {
          if (!RE_IMAGEN.test(archivo)) continue;
          try {
            const contenido = await readFile(join(dir, archivo));
            listaImagenes.push({
              archivo,
              dataUrl: `data:${mimeDeArchivo(archivo)};base64,${contenido.toString("base64")}`,
            });
          } catch {
            // Una imagen ilegible no debe romper la carga del panel.
          }
        }
      } catch {
        // Carpeta de producto inexistente o ilegible.
      }
      imagenes[slug] = listaImagenes;
    }
  }

  productos.sort((a, b) => String(a.nombre ?? "").localeCompare(String(b.nombre ?? ""), "es"));
  return { config, productos, imagenes, errores };
}

async function ejecutarBuild() {
  await ejecutar(process.execPath, [join(RAIZ, "scripts", "build-productos.mjs")], {
    cwd: RAIZ,
    windowsHide: true,
    timeout: 60_000,
  });
}

async function respaldarDirectorio(slug) {
  const dir = join(RUTA_PRODUCTOS, slug);
  if (!existsSync(dir)) return null;
  const archivos = new Map();
  for (const nombre of await readdir(dir)) {
    archivos.set(nombre, await readFile(join(dir, nombre)));
  }
  return archivos;
}

async function restaurarDirectorio(slug, respaldo) {
  const dir = join(RUTA_PRODUCTOS, slug);
  await rm(dir, { recursive: true, force: true });
  if (respaldo === null) return;
  await mkdir(dir, { recursive: true });
  for (const [nombre, contenido] of respaldo) {
    await writeFile(join(dir, nombre), contenido);
  }
}

async function restaurarYReconstruir(slug, respaldo) {
  await restaurarDirectorio(slug, respaldo);
  try {
    await ejecutarBuild();
  } catch (error) {
    console.error("No se pudo regenerar el índice tras restaurar:", error.message);
  }
}

function decodificarImagen(archivo, base64) {
  if (typeof archivo !== "string" || !RE_IMAGEN.test(archivo)) {
    throw new ErrorHttp(422, `La imagen "${archivo}" tiene un nombre de archivo no permitido.`);
  }
  if (typeof base64 !== "string" || !RE_BASE64.test(base64)) {
    throw new ErrorHttp(422, `El contenido de la imagen "${archivo}" no es válido.`);
  }
  const contenido = Buffer.from(base64, "base64");
  const maximo = extname(archivo).toLowerCase() === ".svg" ? MAX_SVG : MAX_IMAGEN;
  if (contenido.length === 0 || contenido.length > maximo) {
    throw new ErrorHttp(422, `La imagen "${archivo}" está vacía o supera el peso permitido.`);
  }
  return contenido;
}

async function guardarProducto(payload) {
  const producto = payload?.producto;
  if (!producto || typeof producto !== "object" || Array.isArray(producto)) {
    throw new ErrorHttp(422, "Falta el producto a guardar.");
  }
  const slug = producto.slug;
  if (typeof slug !== "string" || !RE_SLUG.test(slug)) {
    throw new ErrorHttp(422, "El slug del producto no es válido.");
  }

  const imagenesNuevas = Array.isArray(payload.imagenesNuevas) ? payload.imagenesNuevas : [];
  const imagenesEliminar = Array.isArray(payload.imagenesEliminar) ? payload.imagenesEliminar : [];
  if (imagenesNuevas.length > 6) {
    throw new ErrorHttp(422, "No se pueden subir más de 6 imágenes a la vez.");
  }

  // Decodifica antes de tocar el disco para no dejar cambios a medias.
  const nuevas = imagenesNuevas.map((imagen) => ({
    archivo: imagen?.archivo,
    contenido: decodificarImagen(imagen?.archivo, imagen?.base64),
  }));

  const respaldo = await respaldarDirectorio(slug);
  const dir = join(RUTA_PRODUCTOS, slug);

  try {
    await mkdir(dir, { recursive: true });

    for (const nombre of imagenesEliminar) {
      if (typeof nombre === "string" && RE_IMAGEN.test(nombre)) {
        await rm(join(dir, basename(nombre)), { force: true });
      }
    }
    for (const imagen of nuevas) {
      await writeFile(join(dir, imagen.archivo), imagen.contenido);
    }
    await writeFile(join(dir, "producto.json"), `${JSON.stringify(producto, null, 2)}\n`, "utf8");

    const errores = await validarProducto(producto, slug);
    if (errores.length > 0) {
      await restaurarYReconstruir(slug, respaldo);
      throw new ErrorHttp(422, "El producto no pasó la validación.", errores);
    }

    await ejecutarBuild();
    return { ok: true, producto };
  } catch (error) {
    if (error instanceof ErrorHttp) throw error;
    await restaurarYReconstruir(slug, respaldo);
    throw new ErrorHttp(500, `No se pudo guardar el producto: ${error.message}`);
  }
}

async function eliminarProducto(payload) {
  const slug = payload?.slug;
  if (typeof slug !== "string" || !RE_SLUG.test(slug)) {
    throw new ErrorHttp(422, "El slug del producto no es válido.");
  }
  const dir = join(RUTA_PRODUCTOS, slug);
  if (!existsSync(dir)) {
    throw new ErrorHttp(404, "El producto ya no existe.");
  }
  const respaldo = await respaldarDirectorio(slug);
  try {
    await rm(dir, { recursive: true, force: true });
    await ejecutarBuild();
    return { ok: true, slug };
  } catch (error) {
    await restaurarYReconstruir(slug, respaldo);
    throw new ErrorHttp(500, `No se pudo eliminar el producto: ${error.message}`);
  }
}

async function guardarConfig(payload) {
  const config = payload?.config;
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new ErrorHttp(422, "Falta la configuración a guardar.");
  }
  const errores = validarConfig(config);
  if (errores.length > 0) {
    throw new ErrorHttp(422, "La configuración no pasó la validación.", errores);
  }
  const configNormalizada = { ...config, version_esquema: VERSION_ESQUEMA };
  const temporal = `${RUTA_CONFIG}.tmp`;
  await writeFile(temporal, `${JSON.stringify(configNormalizada, null, 2)}\n`, "utf8");
  await rename(temporal, RUTA_CONFIG);
  await ejecutarBuild();
  return { ok: true, config: configNormalizada };
}

export async function manejarApiAdminLocal(req, res, url) {
  try {
    const ruta = url.pathname;
    if (req.method === "POST") verificarSolicitudLocal(req);

    if (ruta === "/api/admin/estado" && req.method === "GET") {
      responderJson(res, 200, { ok: true, modo: "local" });
      return;
    }

    if (ruta === "/api/admin/datos" && req.method === "GET") {
      const datos = await cargarDatos();
      responderJson(res, 200, { ok: true, modo: "local", ...datos });
      return;
    }

    if (ruta === "/api/admin/producto" && req.method === "POST") {
      const payload = await leerCuerpo(req);
      const accion = payload?.accion;
      if (accion === "guardar") {
        responderJson(res, 200, await guardarProducto(payload));
        return;
      }
      if (accion === "eliminar") {
        responderJson(res, 200, await eliminarProducto(payload));
        return;
      }
      throw new ErrorHttp(400, "Acción de producto no reconocida.");
    }

    if (ruta === "/api/admin/config" && req.method === "POST") {
      const payload = await leerCuerpo(req);
      responderJson(res, 200, await guardarConfig(payload));
      return;
    }

    responderJson(res, 404, { ok: false, error: "Ruta de administración no encontrada." });
  } catch (error) {
    if (error instanceof ErrorHttp) {
      responderJson(res, error.status, {
        ok: false,
        error: error.message,
        ...(error.errores ? { errores: error.errores } : {}),
      });
      return;
    }
    console.error("Error en API local de administración:", error);
    responderJson(res, 500, { ok: false, error: "Error interno del servidor local." });
  }
}
