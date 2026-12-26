/**
 * Capa de datos del panel admin.
 * - LocalBackend: usa la API de scripts/serve.mjs (solo desarrollo local).
 * - GitHubBackend: publica en el repositorio con un PAT fine-grained (GitHub Pages).
 */
import { REPO_GITHUB } from "./config.js";

const CLAVE_TOKEN = "tc_admin_github_token";
const API_GITHUB = "https://api.github.com";
const RE_IMAGEN = /^[a-z0-9][a-z0-9._-]*\.(webp|jpe?g|png|svg)$/i;
const MIME_IMAGEN = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

export class ErrorApi extends Error {
  constructor(mensaje, { errores = [], status = 0 } = {}) {
    super(mensaje);
    this.name = "ErrorApi";
    this.errores = errores;
    this.status = status;
  }
}

/* -------------------------------------------------------------------------- */
/* Sesión (solo GitHub)                                                        */
/* -------------------------------------------------------------------------- */

export function leerTokenSesion() {
  try {
    return sessionStorage.getItem(CLAVE_TOKEN) ?? "";
  } catch {
    return "";
  }
}

export function guardarTokenSesion(token) {
  try {
    sessionStorage.setItem(CLAVE_TOKEN, token);
  } catch {
    // Si el navegador bloquea sessionStorage, el token vivirá solo en memoria.
  }
}

export function borrarTokenSesion() {
  try {
    sessionStorage.removeItem(CLAVE_TOKEN);
  } catch {
    // Sin sesión que borrar.
  }
}

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                 */
/* -------------------------------------------------------------------------- */

export function textoABase64(texto) {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  const trozo = 0x8000;
  for (let i = 0; i < bytes.length; i += trozo) {
    binario += String.fromCharCode(...bytes.subarray(i, i + trozo));
  }
  return btoa(binario);
}

function ordenarProductos(productos) {
  return [...productos].sort((a, b) => String(a.nombre ?? "").localeCompare(String(b.nombre ?? ""), "es"));
}

/** Detecta si hay API local disponible; si no, asume GitHub Pages. */
export async function detectarModo() {
  const hostLocal = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  if (window.location.protocol.startsWith("http") && hostLocal) {
    try {
      const respuesta = await fetch("/api/admin/estado", { cache: "no-store" });
      if (respuesta.ok) {
        const datos = await respuesta.json();
        if (datos?.ok && datos.modo === "local") return "local";
      }
    } catch {
      // Sin API local: se usará GitHub.
    }
  }
  return "github";
}

/* -------------------------------------------------------------------------- */
/* Backend local (desarrollo)                                                 */
/* -------------------------------------------------------------------------- */

class LocalBackend {
  constructor() {
    this.modo = "local";
  }

  async _json(ruta, opciones = {}) {
    let respuesta;
    try {
      respuesta = await fetch(ruta, { cache: "no-store", ...opciones });
    } catch {
      throw new ErrorApi("No se pudo conectar con el servidor local. ¿Sigue corriendo npm run serve?");
    }
    let datos = null;
    try {
      datos = await respuesta.json();
    } catch {
      // Respuesta sin JSON.
    }
    if (!respuesta.ok || datos?.ok === false) {
      throw new ErrorApi(datos?.error ?? `El servidor local respondió HTTP ${respuesta.status}.`, {
        errores: Array.isArray(datos?.errores) ? datos.errores : [],
        status: respuesta.status,
      });
    }
    return datos;
  }

  async listar() {
    const datos = await this._json("/api/admin/datos");
    return {
      config: datos.config,
      productos: ordenarProductos(datos.productos ?? []),
      imagenes: datos.imagenes ?? {},
      errores: datos.errores ?? [],
    };
  }

  async guardarProducto({ producto, imagenesNuevas = [], imagenesEliminar = [] }) {
    const datos = await this._json("/api/admin/producto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        accion: "guardar",
        producto,
        imagenesNuevas: imagenesNuevas.map(({ archivo, base64 }) => ({ archivo, base64 })),
        imagenesEliminar,
      }),
    });
    return { mensaje: "Producto guardado en tu equipo y catálogo actualizado.", datos };
  }

  async eliminarProducto(slug) {
    await this._json("/api/admin/producto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "eliminar", slug }),
    });
    return { mensaje: "Producto eliminado de tu equipo y del catálogo." };
  }

  async guardarConfig(config) {
    await this._json("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config }),
    });
    return { mensaje: "Configuración guardada en data/config.json." };
  }
}

/* -------------------------------------------------------------------------- */
/* Backend GitHub                                                             */
/* -------------------------------------------------------------------------- */

class GitHubBackend {
  constructor(token, repo = REPO_GITHUB) {
    this.modo = "github";
    this.token = token;
    this.owner = repo.owner;
    this.repo = repo.repo;
    this.branch = repo.branch;
  }

  get _repoRuta() {
    return `/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`;
  }

  _mensajeError(status, datos, permitirConflicto = false) {
    const mensajeGitHub = typeof datos?.message === "string" ? datos.message : "";
    if (status === 401) return "El token de GitHub no es válido o expiró. Genera uno nuevo e inténtalo otra vez.";
    if (status === 403) {
      if (/rate limit/i.test(mensajeGitHub)) {
        return "GitHub limitó temporalmente las solicitudes. Espera unos minutos e inténtalo de nuevo.";
      }
      return "El token no tiene permiso para leer o escribir en este repositorio. Revisa que incluya Contents: Read and write.";
    }
    if (status === 404) {
      return `No se encontró ${this.owner}/${this.repo} o la rama "${this.branch}". Verifica el repositorio y el acceso del token.`;
    }
    if (permitirConflicto && (status === 409 || status === 422)) return mensajeGitHub || "La rama cambió mientras publicabas.";
    return mensajeGitHub ? `GitHub rechazó la operación: ${mensajeGitHub}` : `GitHub respondió HTTP ${status}.`;
  }

  async _solicitud(ruta, { method = "GET", body, raw = false, permitirConflicto = false } = {}) {
    const cabeceras = {
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
      Authorization: `Bearer ${this.token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (body !== undefined) cabeceras["Content-Type"] = "application/json";

    let respuesta;
    try {
      respuesta = await fetch(`${API_GITHUB}${ruta}`, {
        method,
        headers: cabeceras,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store",
      });
    } catch {
      throw new ErrorApi("No se pudo conectar con GitHub. Revisa tu conexión a internet.");
    }

    if (!respuesta.ok) {
      let datos = null;
      try {
        datos = await respuesta.json();
      } catch {
        // Respuesta de error sin JSON.
      }
      const errores = Array.isArray(datos?.errors)
        ? datos.errors.map((error) => error?.message ?? (typeof error === "string" ? error : JSON.stringify(error)))
        : [];
      throw new ErrorApi(this._mensajeError(respuesta.status, datos, permitirConflicto), {
        errores,
        status: respuesta.status,
      });
    }

    if (raw) return respuesta.json();
    if (respuesta.status === 204) return null;
    return respuesta.json();
  }

  async conectar() {
    const repo = await this._solicitud(`${this._repoRuta}`);
    const ref = await this._solicitud(`${this._repoRuta}/git/ref/heads/${encodeURIComponent(this.branch)}`);
    if (!ref?.object?.sha) {
      throw new ErrorApi(`La rama "${this.branch}" no tiene commits o no existe en ${this.owner}/${this.repo}.`);
    }
    return { nombreCompleto: repo.full_name, privado: Boolean(repo.private), rama: this.branch };
  }

  async _leerJsonArchivo(ruta) {
    const codificada = ruta.split("/").map(encodeURIComponent).join("/");
    return this._solicitud(
      `${this._repoRuta}/contents/${codificada}?ref=${encodeURIComponent(this.branch)}`,
      { raw: true },
    );
  }

  async listar() {
    const arbol = await this._solicitud(
      `${this._repoRuta}/git/trees/${encodeURIComponent(this.branch)}?recursive=1`,
    );
    const entradas = (arbol.tree ?? []).filter((entrada) => entrada.type === "blob");
    const errores = [];

    const config = await this._leerJsonArchivo("data/config.json");

    const rutasProducto = entradas
      .map((entrada) => entrada.path)
      .filter((ruta) => /^productos\/[^/]+\/producto\.json$/.test(ruta));

    const productos = [];
    const imagenes = {};

    for (const rutaProducto of rutasProducto) {
      const slug = rutaProducto.split("/")[1];
      imagenes[slug] = [];
      try {
        productos.push(await this._leerJsonArchivo(rutaProducto));
      } catch (error) {
        errores.push(`No se pudo leer ${rutaProducto}: ${error.message}`);
      }

      const prefijo = `productos/${slug}/`;
      const archivosImagen = entradas.filter((entrada) => {
        if (!entrada.path.startsWith(prefijo)) return false;
        const nombre = entrada.path.slice(prefijo.length);
        return !nombre.includes("/") && RE_IMAGEN.test(nombre);
      });

      for (const entrada of archivosImagen) {
        const archivo = entrada.path.slice(prefijo.length);
        try {
          const blob = await this._solicitud(`${this._repoRuta}/git/blobs/${entrada.sha}`);
          const contenido = String(blob.content ?? "").replace(/\s+/g, "");
          const extension = `.${archivo.split(".").pop()?.toLowerCase() ?? ""}`;
          const mime = MIME_IMAGEN[extension] ?? "application/octet-stream";
          imagenes[slug].push({ archivo, dataUrl: `data:${mime};base64,${contenido}` });
        } catch (error) {
          errores.push(`No se pudo cargar la imagen ${entrada.path}: ${error.message}`);
        }
      }
    }

    return { config, productos: ordenarProductos(productos), imagenes, errores };
  }

  async _crearBlob(contenidoBase64) {
    const blob = await this._solicitud(`${this._repoRuta}/git/blobs`, {
      method: "POST",
      body: { content: contenidoBase64, encoding: "base64" },
    });
    return blob.sha;
  }

  async _publicar(archivos, { eliminados = [], prefijoEliminar = "", mensaje }) {
    for (let intento = 1; intento <= 3; intento += 1) {
      const ref = await this._solicitud(`${this._repoRuta}/git/ref/heads/${encodeURIComponent(this.branch)}`);
      const headSha = ref?.object?.sha;
      if (!headSha) throw new ErrorApi(`No se pudo leer la rama "${this.branch}".`);

      const commitBase = await this._solicitud(`${this._repoRuta}/git/commits/${headSha}`);
      const baseTreeSha = commitBase?.tree?.sha;
      if (!baseTreeSha) throw new ErrorApi("No se pudo leer el árbol base del repositorio.");

      let rutasEliminar = new Set(eliminados);
      if (prefijoEliminar || rutasEliminar.size > 0) {
        const arbolActual = await this._solicitud(`${this._repoRuta}/git/trees/${headSha}?recursive=1`);
        const existentes = new Set((arbolActual.tree ?? []).filter((e) => e.type === "blob").map((e) => e.path));
        if (prefijoEliminar) {
          for (const ruta of existentes) {
            if (ruta.startsWith(prefijoEliminar)) rutasEliminar.add(ruta);
          }
        }
        // Solo se borran rutas que existen y que no se estén reemplazando en el mismo commit.
        rutasEliminar = new Set([...rutasEliminar].filter((ruta) => existentes.has(ruta) && !archivos.has(ruta)));
      }

      if (archivos.size === 0 && rutasEliminar.size === 0) {
        throw new ErrorApi("No hay cambios que publicar.");
      }

      const entradas = [];
      for (const [ruta, contenidoBase64] of archivos) {
        const sha = await this._crearBlob(contenidoBase64);
        entradas.push({ path: ruta, mode: "100644", type: "blob", sha });
      }
      for (const ruta of rutasEliminar) {
        entradas.push({ path: ruta, mode: "100644", type: "blob", sha: null });
      }

      const nuevoArbol = await this._solicitud(`${this._repoRuta}/git/trees`, {
        method: "POST",
        body: { base_tree: baseTreeSha, tree: entradas },
      });

      const nuevoCommit = await this._solicitud(`${this._repoRuta}/git/commits`, {
        method: "POST",
        body: { message: mensaje, tree: nuevoArbol.sha, parents: [headSha] },
      });

      try {
        await this._solicitud(`${this._repoRuta}/git/refs/heads/${encodeURIComponent(this.branch)}`, {
          method: "PATCH",
          body: { sha: nuevoCommit.sha, force: false },
          permitirConflicto: true,
        });
      } catch (error) {
        const conflicto = error instanceof ErrorApi && (error.status === 409 || error.status === 422);
        if (conflicto && intento < 3) continue;
        if (conflicto) {
          throw new ErrorApi(
            "La rama cambió mientras publicabas y no se pudo aplicar el cambio. Recarga el panel e inténtalo de nuevo.",
            { status: error.status },
          );
        }
        throw error;
      }

      return {
        mensaje: "Publicado en GitHub. La tienda se actualizará cuando termine la Action de Pages (aproximadamente 1 minuto).",
        commitSha: nuevoCommit.sha,
        commitUrl: `https://github.com/${this.owner}/${this.repo}/commit/${nuevoCommit.sha}`,
      };
    }
    throw new ErrorApi("No se pudo publicar después de varios intentos. Inténtalo de nuevo.");
  }

  async guardarProducto({ producto, imagenesNuevas = [], imagenesEliminar = [], esNuevo = false }) {
    const archivos = new Map();
    archivos.set(
      `productos/${producto.slug}/producto.json`,
      textoABase64(`${JSON.stringify(producto, null, 2)}\n`),
    );
    for (const imagen of imagenesNuevas) {
      archivos.set(`productos/${producto.slug}/${imagen.archivo}`, imagen.base64);
    }
    const eliminados = imagenesEliminar.map((archivo) => `productos/${producto.slug}/${archivo}`);
    const accion = esNuevo ? "agrega" : "actualiza";
    return this._publicar(archivos, {
      eliminados,
      mensaje: `feat(catalogo): ${accion} ${producto.nombre}`,
    });
  }

  async eliminarProducto(slug) {
    return this._publicar(new Map(), {
      prefijoEliminar: `productos/${slug}/`,
      mensaje: `feat(catalogo): elimina ${slug}`,
    });
  }

  async guardarConfig(config) {
    const archivos = new Map([["data/config.json", textoABase64(`${JSON.stringify(config, null, 2)}\n`)]]);
    return this._publicar(archivos, { mensaje: "chore(config): actualiza configuración de la tienda" });
  }
}

/* -------------------------------------------------------------------------- */
/* Fábrica                                                                    */
/* -------------------------------------------------------------------------- */

export function crearBackendLocal() {
  return new LocalBackend();
}

export function crearBackendGitHub(token, repo = REPO_GITHUB) {
  return new GitHubBackend(token, repo);
}
