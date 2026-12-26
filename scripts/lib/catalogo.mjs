/**
 * Utilidades compartidas de validación y construcción del catálogo.
 * Se usan en local (npm run validate / npm run build) y en GitHub Actions.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const RUTA_DATA = join(RAIZ, "data");
export const RUTA_CONFIG = join(RUTA_DATA, "config.json");
export const RUTA_PRODUCTOS = join(RAIZ, "productos");
export const RUTA_INDICE = join(RUTA_DATA, "productos.json");
export const VERSION_ESQUEMA = "1.0";

const RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RE_IMAGEN = /^[a-z0-9][a-z0-9._-]*\.(webp|jpe?g|png|svg)$/i;
const MAX_IMAGEN_RASTER = 2 * 1024 * 1024;
const MAX_IMAGEN_SVG = 512 * 1024;

// Términos que no deben usarse como promesas médicas o regulatorias.
const TERMINOS_PROHIBIDOS = [
  /\bcur(?:a|ar|as|an|ativo|ativa|ativos|ativas|acion|aciones)\b/,
  /\bmilagros[oa]s?\b/,
  /\bmedicinal(?:es)?\b/,
  /\bgarantiz(?:a|ar|ado|ada|ados|adas)\b/,
  /\bclinica(?:mente)?\s+comprobado\b/,
  /\bregenera(?:dor|dora|r)?\b/,
  /\bpreviene\b/,
  /\btrata(?:miento|mientos)?\b/,
];

export function normalizarWhatsApp(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length === 10) return `52${digitos}`;
  return digitos;
}

export function esWhatsAppValido(valor) {
  return /^52\d{10}$/.test(normalizarWhatsApp(valor));
}

function esObjeto(valor) {
  return valor !== null && typeof valor === "object" && !Array.isArray(valor);
}

function esTexto(valor, min = 1, max = Number.POSITIVE_INFINITY) {
  return typeof valor === "string" && valor.trim().length >= min && valor.trim().length <= max;
}

function esEnteroPositivo(valor) {
  return Number.isInteger(valor) && valor > 0 && valor <= 1_000_000;
}

function normalizarParaLint(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function revisarClaims(texto, contexto, errores) {
  const normalizado = normalizarParaLint(texto);
  for (const patron of TERMINOS_PROHIBIDOS) {
    const coincidencia = normalizado.match(patron);
    if (coincidencia) {
      errores.push(`${contexto}: posible promesa médica o regulatoria ("${coincidencia[0]}").`);
    }
  }
}

export function validarConfig(config) {
  const errores = [];
  const e = (mensaje) => errores.push(`data/config.json: ${mensaje}`);

  if (!esObjeto(config)) {
    return ["data/config.json: el archivo debe contener un objeto JSON."];
  }
  if (config.version_esquema !== VERSION_ESQUEMA) {
    e(`version_esquema debe ser "${VERSION_ESQUEMA}".`);
  }

  const tienda = config.tienda;
  if (!esObjeto(tienda)) {
    e("falta el objeto tienda.");
  } else {
    if (!esTexto(tienda.nombre, 2, 60)) e("tienda.nombre debe tener entre 2 y 60 caracteres.");
    if (tienda.moneda !== "MXN") e('tienda.moneda debe ser "MXN".');
    if (!esWhatsAppValido(tienda.whatsapp)) {
      e("tienda.whatsapp debe ser un número de México de 10 dígitos o con lada 52 (12 dígitos).");
    }
    if (!esTexto(tienda.whatsapp_mensaje, 5, 300)) e("tienda.whatsapp_mensaje es obligatorio (5 a 300 caracteres).");
    if (tienda.horario !== undefined && !esTexto(tienda.horario, 2, 100)) e("tienda.horario no es válido.");
    if (tienda.envios !== undefined && !esTexto(tienda.envios, 2, 100)) e("tienda.envios no es válido.");
    if (tienda.pago !== undefined && !esTexto(tienda.pago, 2, 100)) e("tienda.pago no es válido.");
  }

  const hero = config.hero;
  if (!esObjeto(hero)) {
    e("falta el objeto hero.");
  } else {
    if (!esTexto(hero.etiqueta, 2, 80)) e("hero.etiqueta es obligatorio (2 a 80 caracteres).");
    if (!esTexto(hero.titulo, 5, 120)) e("hero.titulo es obligatorio (5 a 120 caracteres).");
    if (!esTexto(hero.subtitulo, 10, 320)) e("hero.subtitulo es obligatorio (10 a 320 caracteres).");
  }

  const seo = config.seo;
  if (!esObjeto(seo)) {
    e("falta el objeto seo.");
  } else {
    if (!esTexto(seo.titulo, 5, 70)) e("seo.titulo debe tener entre 5 y 70 caracteres.");
    if (!esTexto(seo.descripcion, 10, 160)) e("seo.descripcion debe tener entre 10 y 160 caracteres.");
  }

  if (config.pie !== undefined) {
    if (!esObjeto(config.pie) || !esTexto(config.pie.texto, 2, 160)) e("pie.texto no es válido.");
  }

  return errores;
}

export async function validarProducto(producto, slugCarpeta) {
  const errores = [];
  const e = (mensaje) => errores.push(`productos/${slugCarpeta}/producto.json: ${mensaje}`);
  const dirProducto = join(RUTA_PRODUCTOS, slugCarpeta);

  if (!esObjeto(producto)) {
    return [`productos/${slugCarpeta}/producto.json: debe contener un objeto JSON.`];
  }
  if (producto.version_esquema !== VERSION_ESQUEMA) {
    e(`version_esquema debe ser "${VERSION_ESQUEMA}".`);
  }
  if (typeof producto.slug !== "string" || !RE_SLUG.test(producto.slug) || producto.slug.length > 80) {
    e("slug inválido (minúsculas, números y guiones).");
  } else if (producto.slug !== slugCarpeta) {
    e(`el slug "${producto.slug}" no coincide con la carpeta "${slugCarpeta}".`);
  }
  if (!esTexto(producto.nombre, 3, 100)) e("nombre debe tener entre 3 y 100 caracteres.");
  if (!esTexto(producto.categoria, 2, 40)) e("categoria debe tener entre 2 y 40 caracteres.");
  if (!esTexto(producto.descripcion_corta, 10, 220)) e("descripcion_corta debe tener entre 10 y 220 caracteres.");
  if (!esTexto(producto.descripcion, 20, 3000)) e("descripcion debe tener entre 20 y 3000 caracteres.");
  if (producto.moneda !== "MXN") e('moneda debe ser "MXN".');
  if (typeof producto.destacado !== "boolean") e("destacado debe ser true o false.");
  if (typeof producto.activo !== "boolean") e("activo debe ser true o false.");
  if (producto.orden !== undefined && (!Number.isInteger(producto.orden) || producto.orden < 0)) {
    e("orden debe ser un entero mayor o igual a 0.");
  }
  if (typeof producto.actualizado_en !== "string" || Number.isNaN(Date.parse(producto.actualizado_en))) {
    e("actualizado_en debe ser una fecha ISO-8601 válida.");
  }

  if (producto.etiquetas !== undefined) {
    if (!Array.isArray(producto.etiquetas) || producto.etiquetas.length > 6) {
      e("etiquetas debe ser una lista de máximo 6 elementos.");
    } else {
      producto.etiquetas.forEach((etiqueta, i) => {
        if (!esTexto(etiqueta, 1, 30)) e(`etiquetas[${i}] debe tener entre 1 y 30 caracteres.`);
      });
    }
  }

  const presentaciones = producto.presentaciones;
  if (!Array.isArray(presentaciones) || presentaciones.length === 0 || presentaciones.length > 8) {
    e("presentaciones debe ser una lista de 1 a 8 elementos.");
  } else {
    const ids = new Set();
    presentaciones.forEach((p, i) => {
      const ctx = `presentaciones[${i}]`;
      if (!esObjeto(p)) {
        e(`${ctx} debe ser un objeto.`);
        return;
      }
      if (typeof p.id !== "string" || !RE_SLUG.test(p.id)) e(`${ctx}.id inválido.`);
      else if (ids.has(p.id)) e(`${ctx}.id duplicado ("${p.id}").`);
      ids.add(p.id);
      if (!esTexto(p.nombre, 2, 80)) e(`${ctx}.nombre debe tener entre 2 y 80 caracteres.`);
      if (!esEnteroPositivo(p.precio)) e(`${ctx}.precio debe ser un entero positivo en MXN.`);
      if (p.precio_comparativo !== null && p.precio_comparativo !== undefined) {
        if (!esEnteroPositivo(p.precio_comparativo)) e(`${ctx}.precio_comparativo debe ser un entero positivo o null.`);
        else if (Number.isInteger(p.precio) && p.precio_comparativo <= p.precio) {
          e(`${ctx}.precio_comparativo debe ser mayor que el precio.`);
        }
      }
    });
  }

  const imagenes = producto.imagenes;
  if (!Array.isArray(imagenes) || imagenes.length === 0 || imagenes.length > 6) {
    e("imagenes debe ser una lista de 1 a 6 elementos.");
  } else {
    for (const [i, imagen] of imagenes.entries()) {
      const ctx = `imagenes[${i}]`;
      if (!esObjeto(imagen) || typeof imagen.archivo !== "string" || !RE_IMAGEN.test(imagen.archivo)) {
        e(`${ctx}.archivo debe ser un nombre de archivo de imagen válido (webp, jpg, png o svg).`);
        continue;
      }
      if (!esTexto(imagen.alt, 3, 160)) e(`${ctx}.alt debe tener entre 3 y 160 caracteres.`);
      const rutaImagen = join(dirProducto, imagen.archivo);
      if (!existsSync(rutaImagen)) {
        e(`no existe la imagen productos/${slugCarpeta}/${imagen.archivo}.`);
      } else {
        try {
          const info = await stat(rutaImagen);
          const esSvg = imagen.archivo.toLowerCase().endsWith(".svg");
          const limite = esSvg ? MAX_IMAGEN_SVG : MAX_IMAGEN_RASTER;
          if (!info.isFile()) e(`imagenes/${imagen.archivo} no es un archivo.`);
          if (info.size > limite) {
            e(`imagenes/${imagen.archivo} pesa ${(info.size / 1024).toFixed(0)} KB; el máximo es ${(limite / 1024).toFixed(0)} KB.`);
          }
        } catch {
          e(`no se pudo leer imagenes/${imagen.archivo}.`);
        }
      }
    }
  }

  // Lint editorial sobre todos los textos visibles.
  const textos = [
    ["nombre", producto.nombre],
    ["categoria", producto.categoria],
    ["descripcion_corta", producto.descripcion_corta],
    ["descripcion", producto.descripcion],
  ];
  if (Array.isArray(producto.etiquetas)) {
    producto.etiquetas.forEach((t, i) => textos.push([`etiquetas[${i}]`, t]));
  }
  if (Array.isArray(producto.presentaciones)) {
    producto.presentaciones.forEach((p, i) => textos.push([`presentaciones[${i}].nombre`, p?.nombre]));
  }
  if (Array.isArray(producto.imagenes)) {
    producto.imagenes.forEach((im, i) => textos.push([`imagenes[${i}].alt`, im?.alt]));
  }
  for (const [campo, texto] of textos) {
    if (typeof texto === "string") revisarClaims(texto, `productos/${slugCarpeta}/producto.json: ${campo}`, errores);
  }

  return errores;
}

export async function cargarCatalogo() {
  const errores = [];
  let config = null;
  const productos = [];

  if (!existsSync(RUTA_CONFIG)) {
    errores.push("No existe data/config.json.");
  } else {
    try {
      config = JSON.parse(readFileSync(RUTA_CONFIG, "utf8").replace(/^\uFEFF/, ""));
      errores.push(...validarConfig(config));
    } catch (error) {
      errores.push(`data/config.json: JSON inválido (${error.message}).`);
    }
  }

  if (!existsSync(RUTA_PRODUCTOS)) {
    errores.push("No existe la carpeta productos/.");
  } else {
    const entradas = await readdir(RUTA_PRODUCTOS, { withFileTypes: true });
    const carpetas = entradas
      .filter((entrada) => entrada.isDirectory() && !entrada.name.startsWith("."))
      .map((entrada) => entrada.name)
      .sort((a, b) => a.localeCompare(b, "es"));

    for (const slug of carpetas) {
      if (!RE_SLUG.test(slug)) {
        errores.push(`productos/${slug}: el nombre de la carpeta no es un slug válido.`);
        continue;
      }
      const rutaProducto = join(RUTA_PRODUCTOS, slug, "producto.json");
      if (!existsSync(rutaProducto)) {
        errores.push(`productos/${slug}: falta producto.json.`);
        continue;
      }
      try {
        const producto = JSON.parse((await readFile(rutaProducto, "utf8")).replace(/^\uFEFF/, ""));
        const erroresProducto = await validarProducto(producto, slug);
        errores.push(...erroresProducto);
        productos.push(producto);
      } catch (error) {
        errores.push(`productos/${slug}/producto.json: JSON inválido (${error.message}).`);
      }
    }
  }

  return { config, productos, errores };
}

export function construirIndice(productos, { ahora = new Date() } = {}) {
  const activos = productos
    .filter((producto) => producto.activo === true)
    .sort((a, b) => {
      const destacado = Number(Boolean(b.destacado)) - Number(Boolean(a.destacado));
      if (destacado !== 0) return destacado;
      const orden = (a.orden ?? 0) - (b.orden ?? 0);
      if (orden !== 0) return orden;
      return a.nombre.localeCompare(b.nombre, "es");
    })
    .map((producto) => {
      const precios = producto.presentaciones.map((p) => p.precio);
      const precioMinimo = Math.min(...precios);
      const presentacionMinima = producto.presentaciones.find((p) => p.precio === precioMinimo);
      return {
        ...producto,
        imagen_principal: `productos/${producto.slug}/${producto.imagenes[0].archivo}`,
        precio_desde: precioMinimo,
        precio_comparativo_desde: presentacionMinima?.precio_comparativo ?? null,
        tiene_multiples_presentaciones: producto.presentaciones.length > 1,
      };
    });

  return {
    version_esquema: VERSION_ESQUEMA,
    generado_en: ahora.toISOString(),
    total: activos.length,
    productos: activos,
  };
}
