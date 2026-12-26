/**
 * Validaciones del panel admin (espejo de scripts/lib/catalogo.mjs).
 * El servidor local y GitHub Actions vuelven a validar siempre.
 */
export const VERSION_ESQUEMA = "1.0";
export const RE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

const RE_IMAGEN = /^[a-z0-9][a-z0-9._-]*\.(webp|jpe?g|png|svg)$/i;

function normalizarParaLint(texto) {
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function revisarClaims(texto, etiqueta, errores) {
  if (typeof texto !== "string") return;
  const normalizado = normalizarParaLint(texto);
  for (const patron of TERMINOS_PROHIBIDOS) {
    const coincidencia = normalizado.match(patron);
    if (coincidencia) {
      errores.push(`${etiqueta}: posible promesa médica o regulatoria ("${coincidencia[0]}").`);
    }
  }
}

function esTexto(valor, min = 1, max = Number.POSITIVE_INFINITY) {
  return typeof valor === "string" && valor.trim().length >= min && valor.trim().length <= max;
}

export function normalizarWhatsApp(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length === 10) return `52${digitos}`;
  return digitos;
}

export function esWhatsAppValido(valor) {
  return /^52\d{10}$/.test(normalizarWhatsApp(valor));
}

export function slugificar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export function validarConfig(config) {
  const errores = [];
  if (!config || typeof config !== "object") return ["La configuración no es válida."];

  if (!esTexto(config.tienda?.nombre, 2, 60)) errores.push("Nombre de la tienda: entre 2 y 60 caracteres.");
  if (config.tienda?.moneda !== "MXN") errores.push('La moneda debe ser "MXN".');
  if (!esWhatsAppValido(config.tienda?.whatsapp)) {
    errores.push("WhatsApp: escribe 10 dígitos de México o 52 + 10 dígitos (12 en total).");
  }
  if (!esTexto(config.tienda?.whatsapp_mensaje, 5, 300)) {
    errores.push("Mensaje de WhatsApp: entre 5 y 300 caracteres.");
  }
  if (config.tienda?.horario !== undefined && !esTexto(config.tienda.horario, 2, 100)) {
    errores.push("Horario: máximo 100 caracteres.");
  }
  if (config.tienda?.envios !== undefined && !esTexto(config.tienda.envios, 2, 100)) {
    errores.push("Texto de envíos: máximo 100 caracteres.");
  }
  if (config.tienda?.pago !== undefined && !esTexto(config.tienda.pago, 2, 100)) {
    errores.push("Texto de pago: máximo 100 caracteres.");
  }

  if (!esTexto(config.hero?.etiqueta, 2, 80)) errores.push("Hero · etiqueta: entre 2 y 80 caracteres.");
  if (!esTexto(config.hero?.titulo, 5, 120)) errores.push("Hero · título: entre 5 y 120 caracteres.");
  if (!esTexto(config.hero?.subtitulo, 10, 320)) errores.push("Hero · subtítulo: entre 10 y 320 caracteres.");

  if (!esTexto(config.seo?.titulo, 5, 70)) errores.push("SEO · título: entre 5 y 70 caracteres.");
  if (!esTexto(config.seo?.descripcion, 10, 160)) errores.push("SEO · descripción: entre 10 y 160 caracteres.");
  if (config.pie !== undefined && !esTexto(config.pie?.texto, 2, 160)) {
    errores.push("Pie de página: entre 2 y 160 caracteres.");
  }
  return errores;
}

/**
 * @param {object} producto Producto armado por el formulario (incluye imagenes[]).
 * @param {string[]} imagenesEliminadas Nombres de archivo que se borrarán del repo.
 * @param {string[]} imagenesNuevas Nombres de archivo nuevos que se subirán.
 */
export function validarProductoCliente(producto, { imagenesEliminadas = [], imagenesNuevas = [] } = {}) {
  const errores = [];
  if (!producto || typeof producto !== "object") return ["El producto no es válido."];

  if (typeof producto.slug !== "string" || !RE_SLUG.test(producto.slug) || producto.slug.length > 80) {
    errores.push("Slug: usa minúsculas, números y guiones (sin espacios ni acentos).");
  }
  if (!esTexto(producto.nombre, 3, 100)) errores.push("Nombre: entre 3 y 100 caracteres.");
  if (!esTexto(producto.categoria, 2, 40)) errores.push("Categoría: entre 2 y 40 caracteres.");
  if (!esTexto(producto.descripcion_corta, 10, 220)) {
    errores.push("Descripción corta: entre 10 y 220 caracteres.");
  }
  if (!esTexto(producto.descripcion, 20, 3000)) errores.push("Descripción: entre 20 y 3000 caracteres.");
  if (producto.moneda !== "MXN") errores.push('La moneda debe ser "MXN".');
  if (!Number.isInteger(producto.orden) || producto.orden < 0) {
    errores.push("Orden: debe ser un número entero mayor o igual a 0.");
  }

  if (!Array.isArray(producto.presentaciones) || producto.presentaciones.length === 0) {
    errores.push("Agrega al menos una presentación con su precio.");
  } else if (producto.presentaciones.length > 8) {
    errores.push("Máximo 8 presentaciones por producto.");
  } else {
    const ids = new Set();
    producto.presentaciones.forEach((presentacion, i) => {
      const n = i + 1;
      if (!RE_SLUG.test(String(presentacion.id ?? ""))) errores.push(`Presentación ${n}: identificador inválido.`);
      else if (ids.has(presentacion.id)) errores.push(`Presentación ${n}: identificador duplicado.`);
      ids.add(presentacion.id);
      if (!esTexto(presentacion.nombre, 2, 80)) errores.push(`Presentación ${n}: nombre entre 2 y 80 caracteres.`);
      if (!Number.isInteger(presentacion.precio) || presentacion.precio <= 0 || presentacion.precio > 1_000_000) {
        errores.push(`Presentación ${n}: precio entero positivo en MXN.`);
      }
      if (presentacion.precio_comparativo !== null && presentacion.precio_comparativo !== undefined) {
        if (
          !Number.isInteger(presentacion.precio_comparativo) ||
          presentacion.precio_comparativo <= 0 ||
          presentacion.precio_comparativo > 1_000_000
        ) {
          errores.push(`Presentación ${n}: precio anterior debe ser un entero positivo o quedar vacío.`);
        } else if (Number.isInteger(presentacion.precio) && presentacion.precio_comparativo <= presentacion.precio) {
          errores.push(`Presentación ${n}: el precio anterior debe ser mayor que el precio actual.`);
        }
      }
    });
  }

  const etiquetas = producto.etiquetas ?? [];
  if (!Array.isArray(etiquetas) || etiquetas.length > 6) {
    errores.push("Etiquetas: máximo 6, separadas por coma.");
  } else {
    etiquetas.forEach((etiqueta, i) => {
      if (!esTexto(etiqueta, 1, 30)) errores.push(`Etiqueta ${i + 1}: entre 1 y 30 caracteres.`);
    });
  }

  const imagenes = Array.isArray(producto.imagenes) ? producto.imagenes : [];
  if (imagenes.length === 0) errores.push("Agrega al menos una imagen.");
  if (imagenes.length > 6) errores.push("Máximo 6 imágenes por producto.");
  imagenes.forEach((imagen, i) => {
    if (typeof imagen.archivo !== "string" || !RE_IMAGEN.test(imagen.archivo)) {
      errores.push(`Imagen ${i + 1}: nombre de archivo inválido.`);
    }
    if (!esTexto(imagen.alt, 3, 160)) errores.push(`Imagen ${i + 1}: texto alternativo entre 3 y 160 caracteres.`);
  });

  const textos = [
    ["Nombre", producto.nombre],
    ["Categoría", producto.categoria],
    ["Descripción corta", producto.descripcion_corta],
    ["Descripción", producto.descripcion],
    ...etiquetas.map((e, i) => [`Etiqueta ${i + 1}`, e]),
    ...(producto.presentaciones ?? []).map((p, i) => [`Presentación ${i + 1}`, p?.nombre]),
    ...imagenes.map((im, i) => [`Imagen ${i + 1} (alt)`, im?.alt]),
  ];
  for (const [etiqueta, texto] of textos) revisarClaims(texto, etiqueta, errores);

  // Nombres de imagen duplicados entre existentes y nuevas.
  const nombres = imagenes.map((im) => im.archivo);
  if (new Set(nombres).size !== nombres.length) errores.push("Hay nombres de imagen repetidos.");

  // Consistencia de archivos a borrar/subir (solo informativo; el backend lo revalida).
  if (imagenesEliminadas.some((archivo) => imagenesNuevas.includes(archivo))) {
    errores.push("Una imagen no puede agregarse y eliminarse al mismo tiempo.");
  }

  return errores;
}
