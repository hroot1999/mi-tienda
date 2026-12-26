import { anioActual, formatearPrecio } from "./formato.js";
import {
  $,
  aplicarConfig,
  asignarTexto,
  crearEtiqueta,
  fijarEnlace,
  fijarMeta,
  obtenerJson,
  recortarTexto,
} from "./tienda.js";
import { crearTarjetaProducto, urlProducto } from "./tarjeta-producto.js";
import {
  CLAVE_CARRITO,
  MAX_CANTIDAD,
  MAX_LINEAS,
  actualizarContadoresCarrito,
  agregarAlCarrito,
  cambiarCantidad,
  eliminarDelCarrito,
  leerCarrito,
  podarCarrito,
  resolverCarrito,
  vaciarCarrito,
} from "./carrito.js";
import { ESTADOS_MX, construirMensajePedido, validarDatosPedido } from "./checkout.js";
import { construirEnlaceWhatsApp, esWhatsAppValido } from "./whatsapp.js";

const CAMPOS_FORMULARIO = [
  "nombre",
  "telefono",
  "codigoPostal",
  "estado",
  "ciudad",
  "colonia",
  "calle",
  "referencias",
];

const estado = {
  config: null,
  productos: [],
  producto: null,
  presentacionId: null,
  cantidad: 1,
  imagenActiva: 0,
  lineas: [],
  pedidoEnviado: false,
  intentoEnvio: false,
};

const refs = {
  carga: $("#producto-carga"),
  estadoContenedor: $("#producto-estado"),
  contenido: $("#producto-contenido"),
  migaProducto: $("#miga-producto"),

  imagen: $("#producto-imagen"),
  miniaturas: $("#producto-miniaturas"),
  etiquetas: $("#producto-etiquetas"),
  categoria: $("#producto-categoria"),
  nombre: $("#producto-nombre"),
  descripcionCorta: $("#producto-descripcion-corta"),
  precio: $("#producto-precio"),
  precioAnterior: $("#producto-precio-anterior"),
  descuento: $("#producto-descuento"),
  presentaciones: $("#producto-presentaciones"),
  presentacionesLista: $("#producto-presentaciones-lista"),
  presentacionUnica: $("#producto-presentacion-unica"),
  cantidad: $("#producto-cantidad"),
  btnRestar: $("#btn-restar"),
  btnSumar: $("#btn-sumar"),
  btnAgregar: $("#btn-agregar-carrito"),
  avisoAgregado: $("#detalle-agregado-aviso"),
  descripcion: $("#producto-descripcion"),
  detalleInfo: $(".detalle-info"),

  relacionados: $("#relacionados"),
  relacionadosGrid: $("#relacionados-grid"),

  checkout: $("#checkout"),
  form: $("#form-checkout"),
  checkoutVacio: $("#checkout-vacio"),
  checkoutCampos: $("#checkout-campos"),
  checkoutExito: $("#checkout-exito"),
  checkoutExitoEnlace: $("#checkout-exito-enlace"),
  btnNuevoPedido: $("#btn-nuevo-pedido"),
  errorGeneral: $("#checkout-error-general"),
  estadoSelect: $("#co-estado"),
  resumenLineas: $("#resumen-lineas"),
  resumenVacio: $("#resumen-vacio"),
  resumenTotales: $("#resumen-totales"),
  resumenSubtotal: $("#resumen-subtotal"),
  resumenTotal: $("#resumen-total"),

  offcanvas: $("#carrito-offcanvas"),
  tituloCantidad: $("#carrito-titulo-cantidad"),
  carritoVacio: $("#carrito-vacio"),
  carritoLineas: $("#carrito-lineas"),
  carritoPie: $("#carrito-pie"),
  carritoTotal: $("#carrito-total"),
  btnIrCheckout: $("#btn-ir-checkout"),
  btnVaciarCarrito: $("#btn-vaciar-carrito"),
};

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                  */
/* -------------------------------------------------------------------------- */

function movimientoReducido() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function desplazarHacia(elemento, block = "start") {
  elemento?.scrollIntoView({ behavior: movimientoReducido() ? "auto" : "smooth", block });
}

function moneda() {
  return estado.producto?.moneda ?? estado.config?.tienda?.moneda ?? "MXN";
}

function rutaImagen(archivo) {
  return `productos/${encodeURIComponent(estado.producto.slug)}/${encodeURIComponent(archivo)}`;
}

function presentacionSeleccionada() {
  const presentaciones = estado.producto?.presentaciones ?? [];
  return (
    presentaciones.find((presentacion) => presentacion.id === estado.presentacionId) ??
    presentaciones[0] ??
    null
  );
}

function crearIcono(clase) {
  const icono = document.createElement("i");
  icono.className = clase;
  icono.setAttribute("aria-hidden", "true");
  return icono;
}

/* -------------------------------------------------------------------------- */
/* Estados de página (cargando / error / no encontrado)                        */
/* -------------------------------------------------------------------------- */

function mostrarEstadoProducto(tipo, titulo, detalle) {
  refs.carga.hidden = true;
  refs.contenido.hidden = true;
  refs.estadoContenedor.replaceChildren();
  refs.estadoContenedor.hidden = false;
  fijarMeta('meta[name="robots"]', "noindex, follow");

  const esError = tipo === "error";
  const caja = document.createElement("div");
  caja.className = `estado-caja ${esError ? "estado-error" : "estado-vacio"}`;

  const icono = document.createElement("i");
  icono.className = esError ? "bi bi-wifi-off" : "bi bi-bag-x";
  icono.setAttribute("aria-hidden", "true");
  caja.append(icono);

  const encabezado = document.createElement("p");
  encabezado.className = "estado-titulo";
  encabezado.textContent = titulo;
  caja.append(encabezado);

  if (detalle) {
    const texto = document.createElement("p");
    texto.className = "estado-detalle";
    texto.textContent = detalle;
    caja.append(texto);
  }

  const acciones = document.createElement("div");
  acciones.className = "estado-acciones";

  if (esError) {
    const reintentar = document.createElement("button");
    reintentar.type = "button";
    reintentar.className = "btn btn-tc-outline";
    reintentar.textContent = "Intentar de nuevo";
    reintentar.addEventListener("click", () => window.location.reload());
    acciones.append(reintentar);
  }

  const verCatalogo = document.createElement("a");
  verCatalogo.className = "btn btn-pedir";
  verCatalogo.href = "index.html#catalogo";
  const iconoCatalogo = document.createElement("i");
  iconoCatalogo.className = "bi bi-bag";
  iconoCatalogo.setAttribute("aria-hidden", "true");
  verCatalogo.append(iconoCatalogo, document.createTextNode("Ver catálogo"));
  acciones.append(verCatalogo);

  const whatsapp = estado.config?.tienda?.whatsapp;
  if (esWhatsAppValido(whatsapp)) {
    const ayuda = document.createElement("a");
    ayuda.className = "btn btn-tc-outline";
    ayuda.href = construirEnlaceWhatsApp(
      whatsapp,
      "Hola, necesito ayuda para encontrar un producto del catálogo.",
    );
    ayuda.target = "_blank";
    ayuda.rel = "noopener noreferrer";
    const iconoWa = document.createElement("i");
    iconoWa.className = "bi bi-whatsapp";
    iconoWa.setAttribute("aria-hidden", "true");
    ayuda.append(iconoWa, document.createTextNode("Escríbenos por WhatsApp"));
    acciones.append(ayuda);
  }

  caja.append(acciones);
  refs.estadoContenedor.append(caja);
}

/* -------------------------------------------------------------------------- */
/* Render del producto                                                         */
/* -------------------------------------------------------------------------- */

function seleccionarImagen(indice) {
  const imagenes = estado.producto?.imagenes ?? [];
  if (!imagenes[indice]) return;
  estado.imagenActiva = indice;
  const imagen = imagenes[indice];
  refs.imagen.src = rutaImagen(imagen.archivo);
  refs.imagen.alt = imagen.alt || estado.producto.nombre;

  for (const boton of refs.miniaturas.querySelectorAll(".galeria-miniatura")) {
    const activo = Number(boton.dataset.indice) === indice;
    boton.classList.toggle("is-active", activo);
    boton.setAttribute("aria-pressed", String(activo));
  }
}

function renderizarGaleria() {
  const imagenes = Array.isArray(estado.producto.imagenes) ? estado.producto.imagenes : [];
  if (imagenes.length === 0) return;

  estado.imagenActiva = 0;
  refs.miniaturas.replaceChildren();

  if (imagenes.length > 1) {
    imagenes.forEach((imagen, indice) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "galeria-miniatura";
      boton.dataset.indice = String(indice);
      boton.setAttribute("aria-label", `Ver imagen ${indice + 1} de ${imagenes.length}: ${imagen.alt}`);
      boton.setAttribute("aria-pressed", String(indice === 0));

      const miniatura = document.createElement("img");
      miniatura.src = rutaImagen(imagen.archivo);
      miniatura.alt = "";
      miniatura.width = 76;
      miniatura.height = 76;
      miniatura.loading = "lazy";
      miniatura.decoding = "async";
      boton.append(miniatura);

      boton.addEventListener("click", () => seleccionarImagen(indice));
      refs.miniaturas.append(boton);
    });
    refs.miniaturas.hidden = false;
  } else {
    refs.miniaturas.hidden = true;
  }

  seleccionarImagen(0);
}

function actualizarPrecio() {
  const presentacion = presentacionSeleccionada();
  if (!presentacion) return;
  const monedaProducto = moneda();

  refs.precio.textContent = formatearPrecio(presentacion.precio, monedaProducto);

  const comparativo = presentacion.precio_comparativo;
  if (Number.isInteger(comparativo) && comparativo > presentacion.precio) {
    refs.precioAnterior.textContent = formatearPrecio(comparativo, monedaProducto);
    refs.precioAnterior.hidden = false;
    const porcentaje = Math.round((1 - presentacion.precio / comparativo) * 100);
    refs.descuento.textContent = porcentaje > 0 ? `${porcentaje}% de descuento` : "";
    refs.descuento.hidden = porcentaje <= 0;
  } else {
    refs.precioAnterior.hidden = true;
    refs.descuento.hidden = true;
  }
}

function renderizarPresentaciones() {
  const presentaciones = estado.producto.presentaciones ?? [];
  refs.presentacionesLista.replaceChildren();

  if (presentaciones.length > 1) {
    refs.presentacionUnica.hidden = true;
    refs.presentaciones.hidden = false;

    for (const presentacion of presentaciones) {
      const opcion = document.createElement("label");
      opcion.className = "presentacion-opcion";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "presentacion";
      radio.value = presentacion.id;
      radio.checked = presentacion.id === estado.presentacionId;
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        estado.presentacionId = presentacion.id;
        actualizarPrecio();
      });

      const contenido = document.createElement("span");
      contenido.className = "presentacion-contenido";

      const nombre = document.createElement("span");
      nombre.className = "presentacion-nombre";
      nombre.textContent = presentacion.nombre;

      const precios = document.createElement("span");
      precios.className = "presentacion-precios";
      const precio = document.createElement("span");
      precio.className = "presentacion-precio";
      precio.textContent = formatearPrecio(presentacion.precio, moneda());
      precios.append(precio);

      if (Number.isInteger(presentacion.precio_comparativo)) {
        const anterior = document.createElement("s");
        anterior.className = "presentacion-anterior";
        anterior.textContent = formatearPrecio(presentacion.precio_comparativo, moneda());
        precios.append(anterior);
      }

      contenido.append(nombre, precios);
      opcion.append(radio, contenido);
      refs.presentacionesLista.append(opcion);
    }
  } else {
    refs.presentaciones.hidden = true;
    const unica = presentaciones[0];
    refs.presentacionUnica.replaceChildren();
    if (unica) {
      const etiqueta = document.createElement("span");
      etiqueta.textContent = "Presentación: ";
      const valor = document.createElement("strong");
      valor.textContent = unica.nombre;
      refs.presentacionUnica.append(etiqueta, valor);
      refs.presentacionUnica.hidden = false;
    } else {
      refs.presentacionUnica.hidden = true;
    }
  }
}

function renderizarDescripcion() {
  const texto = String(estado.producto.descripcion ?? "").trim();
  const parrafos = texto
    .split(/\n+/)
    .map((parrafo) => parrafo.trim())
    .filter(Boolean);
  refs.descripcion.replaceChildren();

  if (parrafos.length === 0) {
    refs.descripcion.textContent = texto;
    return;
  }
  for (const parrafo of parrafos) {
    const p = document.createElement("p");
    p.textContent = parrafo;
    refs.descripcion.append(p);
  }
}

function renderizarProducto() {
  const producto = estado.producto;
  const nombreTienda = estado.config?.tienda?.nombre ?? "Mi Tienda";
  const tituloSeo = `${producto.nombre} | ${nombreTienda}`;
  const descripcionSeo = recortarTexto(
    producto.descripcion_corta || producto.descripcion || "",
    160,
  );

  // SEO y metadatos sociales de la ficha (el HTML trae valores por defecto para rastreadores sin JS).
  document.title = tituloSeo;
  fijarMeta('meta[name="description"]', descripcionSeo);
  fijarMeta('meta[property="og:title"]', tituloSeo);
  fijarMeta('meta[name="twitter:title"]', tituloSeo);
  fijarMeta('meta[property="og:description"]', descripcionSeo);
  fijarMeta('meta[name="twitter:description"]', descripcionSeo);
  fijarMeta('meta[property="og:site_name"]', nombreTienda);
  fijarMeta('meta[name="robots"]', "index, follow");

  const urlAbsoluta = new URL(
    `producto.html?slug=${encodeURIComponent(producto.slug)}`,
    window.location.href,
  ).href;
  fijarEnlace("canonical", urlAbsoluta);
  fijarMeta('meta[property="og:url"]', urlAbsoluta);

  const primeraImagen = Array.isArray(producto.imagenes) ? producto.imagenes[0]?.archivo : "";
  if (primeraImagen) {
    const imagenAbsoluta = new URL(rutaImagen(primeraImagen), window.location.href).href;
    const imagenAlt = `${producto.nombre} · ${nombreTienda}`;
    fijarMeta('meta[property="og:image"]', imagenAbsoluta);
    fijarMeta('meta[name="twitter:image"]', imagenAbsoluta);
    fijarMeta('meta[property="og:image:alt"]', imagenAlt);
    fijarMeta('meta[name="twitter:image:alt"]', imagenAlt);
    $('meta[property="og:image:width"]')?.removeAttribute("content");
    $('meta[property="og:image:height"]')?.removeAttribute("content");
  }

  refs.migaProducto.textContent = producto.nombre;

  refs.etiquetas.replaceChildren();
  for (const etiqueta of Array.isArray(producto.etiquetas) ? producto.etiquetas : []) {
    refs.etiquetas.append(crearEtiqueta(etiqueta, "badge-etiqueta"));
  }
  refs.etiquetas.hidden = refs.etiquetas.children.length === 0;

  refs.categoria.textContent = producto.categoria;
  refs.nombre.textContent = producto.nombre;
  refs.descripcionCorta.textContent = producto.descripcion_corta;

  renderizarGaleria();
  renderizarPresentaciones();
  actualizarPrecio();
  renderizarDescripcion();
  fijarCantidad(1);
}

function renderizarRelacionados() {
  const otros = estado.productos.filter((producto) => producto.slug !== estado.producto.slug);
  if (otros.length === 0) {
    refs.relacionados.hidden = true;
    return;
  }

  const mismaCategoria = otros.filter((producto) => producto.categoria === estado.producto.categoria);
  const resto = otros.filter((producto) => producto.categoria !== estado.producto.categoria);
  const seleccionados = [...mismaCategoria, ...resto].slice(0, 4);

  refs.relacionadosGrid.replaceChildren(
    ...seleccionados.map((producto) => crearTarjetaProducto(producto, estado.config)),
  );
  refs.relacionados.hidden = false;
}

/* -------------------------------------------------------------------------- */
/* Cantidad                                                                    */
/* -------------------------------------------------------------------------- */

function fijarCantidad(valor) {
  const numero = Math.trunc(Number(valor));
  estado.cantidad = Number.isFinite(numero)
    ? Math.min(MAX_CANTIDAD, Math.max(1, numero))
    : 1;
  refs.cantidad.value = String(estado.cantidad);
  refs.btnRestar.disabled = estado.cantidad <= 1;
  refs.btnSumar.disabled = estado.cantidad >= MAX_CANTIDAD;
}

/* -------------------------------------------------------------------------- */
/* Carrito: vista previa lateral, resumen y checkout                           */
/* -------------------------------------------------------------------------- */

function crearLineaCarrito(linea) {
  const monedaLinea = linea.producto.moneda ?? moneda();
  const li = document.createElement("li");
  li.className = "carrito-linea";
  li.dataset.clave = linea.clave;

  const figura = document.createElement("div");
  figura.className = "carrito-linea-imagen";
  const imagen = document.createElement("img");
  imagen.src = linea.producto.imagen_principal;
  imagen.alt = "";
  imagen.width = 68;
  imagen.height = 68;
  imagen.loading = "lazy";
  imagen.decoding = "async";
  figura.append(imagen);

  const cuerpo = document.createElement("div");
  cuerpo.className = "carrito-linea-cuerpo";

  const cabeza = document.createElement("div");
  cabeza.className = "carrito-linea-cabeza";

  const nombre = document.createElement("p");
  nombre.className = "carrito-linea-nombre";
  const enlace = document.createElement("a");
  enlace.href = urlProducto(linea.slug);
  enlace.textContent = linea.producto.nombre;
  nombre.append(enlace);

  const quitar = document.createElement("button");
  quitar.type = "button";
  quitar.className = "btn-quitar";
  quitar.dataset.accion = "quitar";
  quitar.title = "Quitar del carrito";
  quitar.setAttribute(
    "aria-label",
    `Quitar ${linea.producto.nombre} (${linea.presentacion.nombre}) del carrito`,
  );
  const iconoQuitar = document.createElement("i");
  iconoQuitar.className = "bi bi-trash3";
  iconoQuitar.setAttribute("aria-hidden", "true");
  quitar.append(iconoQuitar);
  quitar.addEventListener("click", () => {
    eliminarDelCarrito(linea.slug, linea.presentacionId);
  });

  cabeza.append(nombre, quitar);

  const presentacion = document.createElement("p");
  presentacion.className = "carrito-linea-presentacion";
  presentacion.textContent = linea.presentacion.nombre;

  const unitario = document.createElement("p");
  unitario.className = "carrito-linea-precio";
  unitario.textContent = `${formatearPrecio(linea.presentacion.precio, monedaLinea)} c/u`;

  const controles = document.createElement("div");
  controles.className = "carrito-linea-controles";

  const control = document.createElement("div");
  control.className = "cantidad-control cantidad-mini";

  const restar = document.createElement("button");
  restar.type = "button";
  restar.className = "btn-cantidad";
  restar.dataset.accion = "restar";
  restar.disabled = linea.cantidad <= 1;
  restar.setAttribute("aria-label", `Quitar una unidad de ${linea.producto.nombre}`);
  restar.append(crearIcono("bi bi-dash-lg"));
  restar.addEventListener("click", () => {
    cambiarCantidad(linea.slug, linea.presentacionId, linea.cantidad - 1);
    enfocarControlCarrito(linea.clave, "restar");
  });

  const input = document.createElement("input");
  input.type = "number";
  input.className = "form-control cantidad-input";
  input.dataset.accion = "input";
  input.min = "1";
  input.max = String(MAX_CANTIDAD);
  input.step = "1";
  input.value = String(linea.cantidad);
  input.setAttribute(
    "aria-label",
    `Cantidad de ${linea.producto.nombre} (${linea.presentacion.nombre})`,
  );
  input.addEventListener("change", () => {
    const numero = Math.trunc(Number(input.value));
    const cantidad = Number.isFinite(numero)
      ? Math.min(MAX_CANTIDAD, Math.max(1, numero))
      : 1;
    if (cantidad === linea.cantidad) {
      input.value = String(linea.cantidad);
      return;
    }
    cambiarCantidad(linea.slug, linea.presentacionId, cantidad);
    enfocarControlCarrito(linea.clave, "input");
  });

  const sumar = document.createElement("button");
  sumar.type = "button";
  sumar.className = "btn-cantidad";
  sumar.dataset.accion = "sumar";
  sumar.disabled = linea.cantidad >= MAX_CANTIDAD;
  sumar.setAttribute("aria-label", `Agregar una unidad de ${linea.producto.nombre}`);
  sumar.append(crearIcono("bi bi-plus-lg"));
  sumar.addEventListener("click", () => {
    cambiarCantidad(linea.slug, linea.presentacionId, linea.cantidad + 1);
    enfocarControlCarrito(linea.clave, "sumar");
  });

  control.append(restar, input, sumar);

  const importe = document.createElement("span");
  importe.className = "carrito-linea-importe";
  importe.textContent = formatearPrecio(linea.importe, monedaLinea);

  controles.append(control, importe);
  cuerpo.append(cabeza, presentacion, unitario, controles);
  li.append(figura, cuerpo);
  return li;
}

function enfocarControlCarrito(clave, accion) {
  window.requestAnimationFrame(() => {
    const linea = [...refs.carritoLineas.children].find(
      (elemento) => elemento.dataset.clave === clave,
    );
    if (!linea) return;
    const candidato = linea.querySelector(`[data-accion="${accion}"]`);
    if (candidato && !candidato.disabled) {
      candidato.focus();
      return;
    }
    linea.querySelector(".cantidad-input")?.focus();
  });
}

function renderizarOffcanvas(lineas, totalUnidades, subtotal) {
  const monedaTienda = estado.config?.tienda?.moneda ?? "MXN";
  const hayProductos = lineas.length > 0;

  refs.tituloCantidad.textContent = hayProductos ? `(${totalUnidades})` : "";
  refs.carritoVacio.hidden = hayProductos;
  refs.carritoPie.hidden = !hayProductos;
  refs.carritoLineas.replaceChildren(...lineas.map(crearLineaCarrito));
  refs.carritoTotal.textContent = formatearPrecio(subtotal, monedaTienda);
}

function crearLineaResumen(linea) {
  const monedaLinea = linea.producto.moneda ?? moneda();
  const li = document.createElement("li");
  li.className = "resumen-linea";

  const info = document.createElement("div");
  info.className = "resumen-linea-info";

  const nombre = document.createElement("p");
  nombre.className = "resumen-linea-nombre";
  nombre.textContent = `${linea.cantidad} × ${linea.producto.nombre}`;

  const detalle = document.createElement("p");
  detalle.className = "resumen-linea-detalle";
  detalle.textContent = `${linea.presentacion.nombre} · ${formatearPrecio(linea.presentacion.precio, monedaLinea)} c/u`;

  info.append(nombre, detalle);

  const importe = document.createElement("span");
  importe.className = "resumen-linea-importe";
  importe.textContent = formatearPrecio(linea.importe, monedaLinea);

  li.append(info, importe);
  return li;
}

function renderizarResumen(lineas, subtotal) {
  const monedaTienda = estado.config?.tienda?.moneda ?? "MXN";
  const hayProductos = lineas.length > 0;

  refs.resumenLineas.replaceChildren(...lineas.map(crearLineaResumen));
  refs.resumenVacio.hidden = hayProductos;
  refs.resumenTotales.hidden = !hayProductos;
  refs.resumenSubtotal.textContent = formatearPrecio(subtotal, monedaTienda);
  refs.resumenTotal.textContent = formatearPrecio(subtotal, monedaTienda);
}

function actualizarCheckout(hayProductos) {
  if (estado.pedidoEnviado) {
    refs.checkoutExito.hidden = false;
    refs.form.hidden = true;
    return;
  }
  refs.checkoutExito.hidden = true;
  refs.form.hidden = false;
  refs.checkoutVacio.hidden = hayProductos;
  refs.checkoutCampos.hidden = !hayProductos;
  if (!hayProductos) {
    refs.errorGeneral.hidden = true;
    refs.errorGeneral.textContent = "";
  }
}

function refrescarCarritoUI() {
  const { lineas, totalUnidades, subtotal } = resolverCarrito(
    leerCarrito(),
    estado.productos,
  );
  estado.lineas = lineas;
  actualizarContadoresCarrito(totalUnidades);
  renderizarOffcanvas(lineas, totalUnidades, subtotal);
  renderizarResumen(lineas, subtotal);
  actualizarCheckout(lineas.length > 0);
}

function abrirCarrito() {
  if (!window.bootstrap?.Offcanvas) return;
  window.bootstrap.Offcanvas.getOrCreateInstance(refs.offcanvas).show();
}

function irACheckout() {
  const ir = () => {
    desplazarHacia(refs.checkout, "start");
    if (refs.checkoutCampos.hidden) return;
    const campoNombre = refs.form.elements["nombre"];
    window.setTimeout(
      () => campoNombre?.focus({ preventScroll: true }),
      movimientoReducido() ? 0 : 450,
    );
  };
  const instancia = window.bootstrap?.Offcanvas?.getInstance(refs.offcanvas);
  if (instancia && refs.offcanvas.classList.contains("show")) {
    refs.offcanvas.addEventListener("hidden.bs.offcanvas", ir, { once: true });
    instancia.hide();
  } else {
    ir();
  }
}

function manejarAgregarAlCarrito() {
  if (!estado.producto) return;
  fijarCantidad(refs.cantidad.value);
  const presentacion = presentacionSeleccionada();
  if (!presentacion) return;

  const itemsActuales = leerCarrito();
  const yaExiste = itemsActuales.some(
    (item) =>
      item.slug === estado.producto.slug && item.presentacionId === presentacion.id,
  );
  if (!yaExiste && itemsActuales.length >= MAX_LINEAS) {
    refs.avisoAgregado.textContent =
      "Tu carrito ya tiene el máximo de 30 productos distintos. Quita uno para agregar otro.";
    refs.avisoAgregado.hidden = false;
    return;
  }

  estado.pedidoEnviado = false;
  agregarAlCarrito({
    slug: estado.producto.slug,
    presentacionId: presentacion.id,
    cantidad: estado.cantidad,
  });

  refs.avisoAgregado.textContent = `Agregado al carrito: ${estado.cantidad} × ${estado.producto.nombre} (${presentacion.nombre}).`;
  refs.avisoAgregado.hidden = false;
  abrirCarrito();
}

/* -------------------------------------------------------------------------- */
/* Formulario COD                                                              */
/* -------------------------------------------------------------------------- */

function poblarEstados() {
  for (const nombre of ESTADOS_MX) {
    const opcion = document.createElement("option");
    opcion.value = nombre;
    opcion.textContent = nombre;
    refs.estadoSelect.append(opcion);
  }
}

function leerFormulario() {
  const campos = refs.form.elements;
  const datos = {};
  for (const campo of CAMPOS_FORMULARIO) {
    datos[campo] = campos[campo]?.value ?? "";
  }
  return datos;
}

function pintarErrores(errores) {
  let primero = null;
  for (const campo of CAMPOS_FORMULARIO) {
    const control = refs.form.elements[campo];
    const mensaje = refs.form.querySelector(`[data-error="${campo}"]`);
    const texto = errores[campo] ?? "";

    if (control) {
      control.classList.toggle("is-invalid", Boolean(texto));
      if (texto) {
        control.setAttribute("aria-invalid", "true");
        if (!primero) primero = control;
      } else {
        control.removeAttribute("aria-invalid");
      }
    }
    if (mensaje) {
      mensaje.textContent = texto;
      mensaje.hidden = !texto;
    }
  }

  const total = Object.keys(errores).length;
  if (total > 0) {
    refs.errorGeneral.textContent =
      total === 1
        ? "Revisa el campo marcado antes de enviar tu pedido."
        : `Revisa los ${total} campos marcados antes de enviar tu pedido.`;
    refs.errorGeneral.hidden = false;
  } else {
    refs.errorGeneral.textContent = "";
    refs.errorGeneral.hidden = true;
  }
  return primero;
}

function manejarEntradaFormulario(evento) {
  const control = evento.target;
  if (!control?.name) return;
  if (!estado.intentoEnvio && !control.classList.contains("is-invalid")) return;
  const { errores } = validarDatosPedido(leerFormulario());
  pintarErrores(errores);
}

function manejarEnvioPedido(evento) {
  evento.preventDefault();
  estado.intentoEnvio = true;

  const { lineas } = resolverCarrito(leerCarrito(), estado.productos);
  if (lineas.length === 0) {
    estado.pedidoEnviado = false;
    refrescarCarritoUI();
    return;
  }

  const { valido, errores, datos } = validarDatosPedido(leerFormulario());
  const primero = pintarErrores(errores);
  if (!valido) {
    primero?.focus({ preventScroll: true });
    primero?.scrollIntoView({
      behavior: movimientoReducido() ? "auto" : "smooth",
      block: "center",
    });
    return;
  }

  let url;
  try {
    const mensaje = construirMensajePedido({ lineas, datos, config: estado.config });
    url = construirEnlaceWhatsApp(estado.config.tienda.whatsapp, mensaje);
  } catch (error) {
    console.error("No se pudo preparar el enlace de WhatsApp:", error);
    refs.errorGeneral.textContent =
      "No pudimos preparar el mensaje de WhatsApp. Revisa tu conexión e inténtalo de nuevo.";
    refs.errorGeneral.hidden = false;
    return;
  }

  // Enlace temporal: mantiene la navegación a wa.me fuera de la CSP del sitio.
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.target = "_blank";
  enlace.rel = "noopener noreferrer";
  enlace.hidden = true;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();

  estado.pedidoEnviado = true;
  estado.intentoEnvio = false;
  refs.form.reset();
  pintarErrores({});
  refs.checkoutExitoEnlace.href = url;
  vaciarCarrito();

  desplazarHacia(refs.checkoutExito, "center");
}

function iniciarNuevoPedido() {
  estado.pedidoEnviado = false;
  estado.intentoEnvio = false;
  refs.form.reset();
  pintarErrores({});
  refs.avisoAgregado.hidden = true;
  refs.avisoAgregado.textContent = "";
  refrescarCarritoUI();
  desplazarHacia(refs.detalleInfo, "start");
}

/* -------------------------------------------------------------------------- */
/* Eventos e inicio                                                            */
/* -------------------------------------------------------------------------- */

function configurarEventos() {
  refs.btnRestar.addEventListener("click", () => fijarCantidad(estado.cantidad - 1));
  refs.btnSumar.addEventListener("click", () => fijarCantidad(estado.cantidad + 1));
  refs.cantidad.addEventListener("change", () => fijarCantidad(refs.cantidad.value));
  refs.btnAgregar.addEventListener("click", manejarAgregarAlCarrito);

  refs.btnIrCheckout.addEventListener("click", irACheckout);
  refs.btnVaciarCarrito.addEventListener("click", () => {
    vaciarCarrito();
    window.requestAnimationFrame(() => {
      refs.carritoVacio.querySelector("button")?.focus();
    });
  });

  refs.form.addEventListener("submit", manejarEnvioPedido);
  refs.form.addEventListener("input", manejarEntradaFormulario);
  refs.form.addEventListener("change", manejarEntradaFormulario);
  refs.btnNuevoPedido.addEventListener("click", iniciarNuevoPedido);

  document.addEventListener("carrito:cambio", refrescarCarritoUI);
  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_CARRITO || evento.key === null) {
      podarCarrito(estado.productos);
      refrescarCarritoUI();
    }
  });
}

async function iniciar() {
  poblarEstados();
  actualizarContadoresCarrito();
  configurarEventos();

  const [resultadoConfig, resultadoIndice] = await Promise.allSettled([
    obtenerJson("data/config.json"),
    obtenerJson("data/productos.json"),
  ]);

  if (resultadoConfig.status !== "fulfilled") {
    console.error("Error al cargar la configuración:", resultadoConfig.reason);
    mostrarEstadoProducto(
      "error",
      "No pudimos cargar el producto.",
      "Revisa tu conexión y vuelve a intentarlo.",
    );
    return;
  }

  try {
    estado.config = resultadoConfig.value;
    aplicarConfig(estado.config);
  } catch (error) {
    console.error("Configuración inválida:", error);
    mostrarEstadoProducto(
      "error",
      "No pudimos preparar la tienda.",
      "Revisa la configuración o vuelve a intentarlo.",
    );
    return;
  }

  if (resultadoIndice.status !== "fulfilled") {
    console.error("Error al cargar el catálogo:", resultadoIndice.reason);
    mostrarEstadoProducto(
      "error",
      "No pudimos cargar el producto.",
      "Revisa tu conexión y vuelve a intentarlo.",
    );
    return;
  }

  estado.productos = Array.isArray(resultadoIndice.value.productos)
    ? resultadoIndice.value.productos
    : [];
  asignarTexto("[data-anio]", String(anioActual()));

  podarCarrito(estado.productos);

  const parametros = new URLSearchParams(window.location.search);
  const slug = parametros.get("slug");
  const quiereAbrirCarrito = parametros.get("carrito") === "1";
  let producto = slug
    ? estado.productos.find((candidato) => candidato.slug === slug)
    : null;

  // El botón de carrito de la home enlaza a producto.html?carrito=1 sin slug:
  // se muestra la ficha del primer producto disponible para poder cerrar el pedido.
  if (!producto && !slug && quiereAbrirCarrito && estado.productos.length > 0) {
    producto = estado.productos[0];
  }

  if (!producto) {
    document.title = `Producto no encontrado | ${estado.config?.tienda?.nombre ?? "Mi Tienda"}`;
    mostrarEstadoProducto(
      "no-encontrado",
      "No encontramos ese producto.",
      "Puede que ya no esté disponible. Explora el catálogo para ver los productos vigentes o escríbenos por WhatsApp.",
    );
    return;
  }

  estado.producto = producto;
  estado.presentacionId = producto.presentaciones[0].id;
  estado.cantidad = 1;

  renderizarProducto();
  renderizarRelacionados();
  refrescarCarritoUI();

  refs.carga.hidden = true;
  refs.contenido.hidden = false;

  if (quiereAbrirCarrito) {
    abrirCarrito();
  }
}

iniciar();
