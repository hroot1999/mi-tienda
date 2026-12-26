/**
 * Carrito de compras persistido en localStorage.
 *
 * Solo guarda identificadores (slug, presentacionId) y cantidad; los nombres,
 * precios e imágenes se resuelven siempre contra data/productos.json para no
 * trabajar con precios obsoletos. Todas las funciones aceptan un almacén
 * opcional para poder probarlas fuera del navegador.
 */
export const CLAVE_CARRITO = "tc_carrito_v1";
export const VERSION_CARRITO = 1;
export const MAX_CANTIDAD = 99;
export const MAX_LINEAS = 30;

const RE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function obtenerAlmacen(almacen) {
  if (almacen !== undefined) return almacen;
  try {
    return typeof globalThis !== "undefined" && globalThis.localStorage
      ? globalThis.localStorage
      : null;
  } catch {
    // Navegadores con almacenamiento bloqueado (modo privado estricto).
    return null;
  }
}

function normalizarCantidad(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return 1;
  return Math.min(MAX_CANTIDAD, Math.max(1, Math.trunc(numero)));
}

function normalizarLineas(lista) {
  if (!Array.isArray(lista)) return [];
  const resultado = [];
  const porClave = new Map();

  for (const item of lista) {
    if (!item || typeof item !== "object") continue;
    const slug = typeof item.slug === "string" ? item.slug : "";
    const presentacionId = typeof item.presentacionId === "string" ? item.presentacionId : "";
    if (!RE_ID.test(slug) || !RE_ID.test(presentacionId)) continue;

    const cantidad = normalizarCantidad(item.cantidad);
    const clave = `${slug}::${presentacionId}`;
    const existente = porClave.get(clave);
    if (existente) {
      existente.cantidad = normalizarCantidad(existente.cantidad + cantidad);
    } else if (resultado.length < MAX_LINEAS) {
      const nueva = { slug, presentacionId, cantidad };
      porClave.set(clave, nueva);
      resultado.push(nueva);
    }
  }
  return resultado;
}

function notificarCambio() {
  if (typeof document !== "undefined" && typeof CustomEvent === "function") {
    document.dispatchEvent(new CustomEvent("carrito:cambio"));
  }
}

export function leerCarrito(almacen) {
  const store = obtenerAlmacen(almacen);
  if (!store) return [];
  try {
    const crudo = store.getItem(CLAVE_CARRITO);
    if (!crudo) return [];
    const datos = JSON.parse(crudo);
    if (!datos || datos.version !== VERSION_CARRITO) return [];
    return normalizarLineas(datos.items);
  } catch {
    return [];
  }
}

export function guardarCarrito(items, almacen) {
  const store = obtenerAlmacen(almacen);
  const limpio = normalizarLineas(items);
  if (store) {
    try {
      store.setItem(
        CLAVE_CARRITO,
        JSON.stringify({ version: VERSION_CARRITO, items: limpio }),
      );
    } catch {
      // Sin espacio o almacenamiento bloqueado: el carrito sigue en memoria en la página.
    }
  }
  notificarCambio();
  return limpio;
}

export function agregarAlCarrito({ slug, presentacionId, cantidad = 1 } = {}, almacen) {
  const actuales = leerCarrito(almacen);
  if (typeof slug !== "string" || typeof presentacionId !== "string") return actuales;
  if (!RE_ID.test(slug) || !RE_ID.test(presentacionId)) return actuales;

  const nuevaCantidad = normalizarCantidad(cantidad);
  const existente = actuales.find(
    (item) => item.slug === slug && item.presentacionId === presentacionId,
  );
  if (existente) {
    existente.cantidad = normalizarCantidad(existente.cantidad + nuevaCantidad);
  } else if (actuales.length < MAX_LINEAS) {
    actuales.push({ slug, presentacionId, cantidad: nuevaCantidad });
  } else {
    return actuales;
  }
  return guardarCarrito(actuales, almacen);
}

export function cambiarCantidad(slug, presentacionId, cantidad, almacen) {
  const actuales = leerCarrito(almacen);
  const linea = actuales.find(
    (item) => item.slug === slug && item.presentacionId === presentacionId,
  );
  if (!linea) return actuales;
  linea.cantidad = normalizarCantidad(cantidad);
  return guardarCarrito(actuales, almacen);
}

export function eliminarDelCarrito(slug, presentacionId, almacen) {
  const actuales = leerCarrito(almacen);
  const filtradas = actuales.filter(
    (item) => !(item.slug === slug && item.presentacionId === presentacionId),
  );
  if (filtradas.length === actuales.length) return actuales;
  return guardarCarrito(filtradas, almacen);
}

export function vaciarCarrito(almacen) {
  return guardarCarrito([], almacen);
}

export function contarUnidades(items) {
  return normalizarLineas(items).reduce((total, item) => total + item.cantidad, 0);
}

/**
 * Cruza las líneas guardadas con el índice vigente de productos.
 * Descarta líneas de productos inexistentes, inactivos o con presentación inválida.
 */
export function resolverCarrito(items, productos) {
  const porSlug = new Map(
    (Array.isArray(productos) ? productos : []).map((producto) => [producto.slug, producto]),
  );
  const lineas = [];
  let totalUnidades = 0;
  let subtotal = 0;

  for (const item of normalizarLineas(items)) {
    const producto = porSlug.get(item.slug);
    if (!producto || !Array.isArray(producto.presentaciones)) continue;
    const presentacion = producto.presentaciones.find(
      (p) => p && p.id === item.presentacionId,
    );
    if (!presentacion || !Number.isInteger(presentacion.precio) || presentacion.precio <= 0) {
      continue;
    }
    const importe = presentacion.precio * item.cantidad;
    lineas.push({
      clave: `${item.slug}::${item.presentacionId}`,
      slug: item.slug,
      presentacionId: item.presentacionId,
      producto,
      presentacion,
      cantidad: item.cantidad,
      importe,
    });
    totalUnidades += item.cantidad;
    subtotal += importe;
  }

  return { lineas, totalUnidades, subtotal };
}

/**
 * Quita del almacenamiento las líneas que ya no existen en el catálogo vigente.
 */
export function podarCarrito(productos, almacen) {
  const actuales = leerCarrito(almacen);
  const { lineas } = resolverCarrito(actuales, productos);
  if (lineas.length === actuales.length) return actuales;
  return guardarCarrito(
    lineas.map((linea) => ({
      slug: linea.slug,
      presentacionId: linea.presentacionId,
      cantidad: linea.cantidad,
    })),
    almacen,
  );
}

/**
 * Actualiza los contadores del carrito en la navegación.
 * Los enlaces marcados con [data-carrito-home] se ocultan cuando no hay productos.
 */
export function actualizarContadoresCarrito(cantidad = contarUnidades(leerCarrito())) {
  if (typeof document === "undefined") return;
  const texto = cantidad > 99 ? "99+" : String(cantidad);
  for (const elemento of document.querySelectorAll("[data-carrito-contador]")) {
    elemento.textContent = texto;
  }
  for (const elemento of document.querySelectorAll("[data-carrito-home]")) {
    elemento.hidden = cantidad === 0;
  }
}
