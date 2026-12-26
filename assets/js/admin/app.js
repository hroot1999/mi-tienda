import { formatearPrecio } from "../formato.js";
import {
  ErrorApi,
  borrarTokenSesion,
  crearBackendGitHub,
  crearBackendLocal,
  detectarModo,
  guardarTokenSesion,
  leerTokenSesion,
} from "./api.js";
import {
  RE_SLUG,
  VERSION_ESQUEMA,
  normalizarWhatsApp,
  slugificar,
  validarConfig,
  validarProductoCliente,
} from "./validacion.js";
import { convertirAWebp, formatearPeso, siguienteNombreImagen } from "./imagenes.js";

/* -------------------------------------------------------------------------- */
/* Referencias del DOM                                                         */
/* -------------------------------------------------------------------------- */

const $ = (id) => document.getElementById(id);

const refs = {
  vistaCarga: $("vista-carga"),
  vistaError: $("vista-error"),
  errorFatalTexto: $("error-fatal-texto"),
  btnReintentar: $("btn-reintentar"),
  vistaLogin: $("vista-login"),
  formLogin: $("form-login"),
  inputToken: $("input-token"),
  loginError: $("login-error"),
  btnConectar: $("btn-conectar"),
  btnConectarTexto: $("btn-conectar-texto"),
  vistaApp: $("vista-app"),
  modoBadge: $("admin-modo-badge"),
  btnSalir: $("btn-salir"),
  tituloVista: $("admin-titulo-vista"),
  subtituloVista: $("admin-subtitulo-vista"),
  tabs: [...document.querySelectorAll(".admin-tab")],
  aviso: $("admin-aviso"),
  vistaProductos: $("vista-productos"),
  productosResumen: $("productos-resumen"),
  btnNuevoProducto: $("btn-nuevo-producto"),
  productosVacio: $("productos-vacio"),
  productosLista: $("productos-lista"),
  vistaFormulario: $("vista-formulario"),
  formProducto: $("form-producto"),
  formTitulo: $("form-titulo"),
  btnCancelarForm: $("btn-cancelar-form"),
  btnCancelarForm2: $("btn-cancelar-form-2"),
  formErrores: $("form-errores"),
  prodNombre: $("prod-nombre"),
  prodSlug: $("prod-slug"),
  prodSlugAyuda: $("prod-slug-ayuda"),
  prodCategoria: $("prod-categoria"),
  categoriasLista: $("categorias-lista"),
  prodDescripcionCorta: $("prod-descripcion-corta"),
  prodDescripcion: $("prod-descripcion"),
  prodEtiquetas: $("prod-etiquetas"),
  presentacionesLista: $("presentaciones-lista"),
  btnAgregarPresentacion: $("btn-agregar-presentacion"),
  prodActivo: $("prod-activo"),
  prodDestacado: $("prod-destacado"),
  prodOrden: $("prod-orden"),
  imagenesLista: $("imagenes-lista"),
  imagenesVacio: $("imagenes-vacio"),
  inputImagenes: $("input-imagenes"),
  imagenesProgreso: $("imagenes-progreso"),
  btnGuardarProducto: $("btn-guardar-producto"),
  btnGuardarTexto: $("btn-guardar-texto"),
  vistaConfiguracion: $("vista-configuracion"),
  formConfig: $("form-config"),
  configErrores: $("config-errores"),
  cfgNombre: $("cfg-nombre"),
  cfgWhatsapp: $("cfg-whatsapp"),
  cfgHorario: $("cfg-horario"),
  cfgMensaje: $("cfg-mensaje"),
  cfgEnvios: $("cfg-envios"),
  cfgPago: $("cfg-pago"),
  cfgPie: $("cfg-pie"),
  cfgHeroEtiqueta: $("cfg-hero-etiqueta"),
  cfgHeroTitulo: $("cfg-hero-titulo"),
  cfgHeroSubtitulo: $("cfg-hero-subtitulo"),
  cfgSeoTitulo: $("cfg-seo-titulo"),
  cfgSeoDescripcion: $("cfg-seo-descripcion"),
  btnGuardarConfig: $("btn-guardar-config"),
  btnGuardarConfigTexto: $("btn-guardar-config-texto"),
  modalEliminar: $("modal-eliminar"),
  eliminarNombre: $("eliminar-nombre"),
  eliminarRuta: $("eliminar-ruta"),
  btnConfirmarEliminar: $("btn-confirmar-eliminar"),
  btnConfirmarEliminarTexto: $("btn-confirmar-eliminar-texto"),
  tplPresentacion: $("tpl-presentacion"),
  tplImagen: $("tpl-imagen"),
};

/* -------------------------------------------------------------------------- */
/* Estado                                                                      */
/* -------------------------------------------------------------------------- */

const MAX_IMAGENES = 6;
const MAX_PRESENTACIONES = 8;

const estado = {
  backend: null,
  modo: null,
  infoConexion: null,
  config: null,
  productos: [],
  imagenes: {},
  erroresCarga: [],
  vista: "productos",
  form: null,
  eliminarSlug: null,
  contadorPresentacion: 0,
  configGuardando: false,
};

/* -------------------------------------------------------------------------- */
/* Utilidades DOM                                                              */
/* -------------------------------------------------------------------------- */

function crear(tag, clase, texto) {
  const elemento = document.createElement(tag);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function crearIcono(nombre) {
  const icono = document.createElement("i");
  icono.className = `bi ${nombre}`;
  icono.setAttribute("aria-hidden", "true");
  return icono;
}

function mensajeDeError(error) {
  if (error?.message) return error.message;
  return "Ocurrió un error inesperado. Inténtalo de nuevo.";
}

function erroresDeError(error) {
  return Array.isArray(error?.errores) ? error.errores : [];
}

function pintarAlerta(elemento, mensaje, errores = []) {
  elemento.replaceChildren();
  const parrafo = crear("p", "", mensaje);
  elemento.append(parrafo);
  if (errores.length > 0) {
    const lista = document.createElement("ul");
    for (const error of errores) lista.append(crear("li", "", String(error)));
    elemento.append(lista);
  }
  elemento.hidden = false;
}

function ocultarAlerta(elemento) {
  elemento.hidden = true;
  elemento.replaceChildren();
}

function bloquearBoton(boton, spanTexto, bloqueado, texto) {
  boton.disabled = bloqueado;
  if (spanTexto && texto) spanTexto.textContent = texto;
}

/* -------------------------------------------------------------------------- */
/* Navegación y avisos                                                         */
/* -------------------------------------------------------------------------- */

function mostrarSolo(seccion) {
  for (const candidata of [refs.vistaCarga, refs.vistaError, refs.vistaLogin, refs.vistaApp]) {
    candidata.hidden = candidata !== seccion;
  }
}

function mostrarAviso(tipo, texto, enlace = null) {
  const aviso = refs.aviso;
  aviso.className = `admin-aviso ${tipo}`;
  aviso.replaceChildren();
  const icono = crearIcono(
    tipo === "exito" ? "bi-check-circle-fill" : tipo === "error" ? "bi-exclamation-triangle-fill" : "bi-info-circle-fill",
  );
  const contenido = document.createElement("div");
  contenido.append(crear("span", "", texto));
  if (enlace?.href) {
    contenido.append(document.createTextNode(" "));
    const anchor = crear("a", "", enlace.texto ?? "Ver detalles");
    anchor.href = enlace.href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    contenido.append(anchor);
  }
  aviso.append(icono, contenido);
  aviso.hidden = false;
}

function ocultarAviso() {
  refs.aviso.hidden = true;
  refs.aviso.replaceChildren();
}

function actualizarBadge() {
  if (estado.modo === "local") {
    refs.modoBadge.textContent = "Modo local · guarda en tu equipo";
    refs.modoBadge.hidden = false;
  } else if (estado.modo === "github") {
    const info = estado.infoConexion;
    refs.modoBadge.textContent = `${info?.nombreCompleto ?? "GitHub"} · rama ${info?.rama ?? "main"}`;
    refs.modoBadge.hidden = false;
  } else {
    refs.modoBadge.hidden = true;
  }
}

function activarVista(nombre, { conservarAviso = false } = {}) {
  if (!conservarAviso) ocultarAviso();
  estado.vista = nombre;
  const esFormulario = nombre === "formulario";

  refs.vistaProductos.hidden = nombre !== "productos";
  refs.vistaFormulario.hidden = !esFormulario;
  refs.vistaConfiguracion.hidden = nombre !== "configuracion";

  const pestanaActiva = esFormulario ? "productos" : nombre;
  for (const tab of refs.tabs) {
    const activa = tab.dataset.vista === pestanaActiva;
    tab.classList.toggle("is-active", activa);
    if (activa) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }

  if (esFormulario) {
    refs.tituloVista.textContent = estado.form?.esNuevo ? "Nuevo producto" : "Editar producto";
    refs.subtituloVista.textContent = "Completa la información y guarda los cambios para actualizar la tienda.";
  } else if (nombre === "configuracion") {
    refs.tituloVista.textContent = "Configuración";
    refs.subtituloVista.textContent = "Datos de la tienda, WhatsApp de pedidos, portada y SEO.";
  } else {
    refs.tituloVista.textContent = "Productos";
    refs.subtituloVista.textContent = "Administra el catálogo que se publica en la tienda.";
  }
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
}

function solicitarVista(nombre) {
  if (estado.vista === "formulario" && estado.form?.sucio) {
    const salir = window.confirm("Tienes cambios sin guardar en el producto. ¿Quieres salir sin guardar?");
    if (!salir) return;
  }
  if (nombre === "configuracion") llenarFormConfig();
  activarVista(nombre);
}

/* -------------------------------------------------------------------------- */
/* Sesión y carga de datos                                                     */
/* -------------------------------------------------------------------------- */

function mostrarLogin() {
  ocultarAlerta(refs.loginError);
  refs.btnSalir.hidden = true;
  refs.modoBadge.hidden = true;
  mostrarSolo(refs.vistaLogin);
}

function mostrarErrorFatal(mensaje) {
  refs.errorFatalTexto.textContent = mensaje;
  refs.btnSalir.hidden = true;
  refs.modoBadge.hidden = true;
  mostrarSolo(refs.vistaError);
}

async function cargarDatos() {
  const datos = await estado.backend.listar();
  if (!datos?.config || !Array.isArray(datos.productos)) {
    throw new ErrorApi("El catálogo recibido no tiene el formato esperado.");
  }
  estado.config = datos.config;
  estado.productos = datos.productos;
  estado.imagenes = datos.imagenes ?? {};
  estado.erroresCarga = Array.isArray(datos.errores) ? datos.errores : [];
}

function mostrarApp() {
  mostrarSolo(refs.vistaApp);
  actualizarBadge();
  refs.btnSalir.hidden = estado.modo !== "github";
  renderProductos();
  activarVista("productos", { conservarAviso: true });
  ocultarAviso();
  if (estado.erroresCarga.length > 0) {
    mostrarAviso(
      "info",
      `Algunos archivos no se pudieron leer: ${estado.erroresCarga.slice(0, 2).join(" ")}`,
    );
  }
}

async function conectarGitHub(tokenCrudo, { silencioso = false } = {}) {
  const token = String(tokenCrudo ?? "").trim();
  if (!token) {
    mostrarLogin();
    pintarAlerta(refs.loginError, "Pega tu token de GitHub para continuar.");
    refs.inputToken.focus();
    return;
  }

  refs.btnConectar.disabled = true;
  refs.btnConectarTexto.textContent = "Conectando…";
  ocultarAlerta(refs.loginError);

  const backend = crearBackendGitHub(token);
  try {
    const info = await backend.conectar();
    estado.backend = backend;
    estado.modo = "github";
    estado.infoConexion = info;
    guardarTokenSesion(token);
    await cargarDatos();
    mostrarApp();
  } catch (error) {
    if (error instanceof ErrorApi && error.status === 401) borrarTokenSesion();
    estado.backend = null;
    estado.modo = null;
    estado.infoConexion = null;
    refs.inputToken.value = "";
    mostrarLogin();
    pintarAlerta(refs.loginError, mensajeDeError(error), erroresDeError(error));
    if (!silencioso) refs.inputToken.focus();
  } finally {
    refs.btnConectar.disabled = false;
    refs.btnConectarTexto.textContent = "Conectar y cargar catálogo";
  }
}

async function iniciarLocal() {
  estado.backend = crearBackendLocal();
  estado.modo = "local";
  estado.infoConexion = null;
  try {
    await cargarDatos();
  } catch (error) {
    mostrarErrorFatal(mensajeDeError(error));
    return;
  }
  mostrarApp();
}

function cerrarSesion() {
  borrarTokenSesion();
  estado.backend = null;
  estado.modo = null;
  estado.infoConexion = null;
  estado.config = null;
  estado.productos = [];
  estado.imagenes = {};
  estado.erroresCarga = [];
  estado.form = null;
  estado.eliminarSlug = null;
  mostrarLogin();
}

async function iniciar() {
  mostrarSolo(refs.vistaCarga);
  const modo = await detectarModo().catch(() => "github");
  if (modo === "local") {
    await iniciarLocal();
    return;
  }
  const token = leerTokenSesion();
  if (token) {
    await conectarGitHub(token, { silencioso: true });
    return;
  }
  mostrarLogin();
}

/* -------------------------------------------------------------------------- */
/* Listado de productos                                                        */
/* -------------------------------------------------------------------------- */

function precioMinimo(producto) {
  const precios = (producto.presentaciones ?? [])
    .map((presentacion) => presentacion?.precio)
    .filter((precio) => Number.isFinite(precio));
  return precios.length > 0 ? Math.min(...precios) : 0;
}

function crearFilaProducto(producto) {
  const fila = crear("article", "admin-producto");
  const imagenArchivo = producto.imagenes?.[0]?.archivo;
  const dataUrl = (estado.imagenes[producto.slug] ?? []).find((imagen) => imagen.archivo === imagenArchivo)?.dataUrl;

  const imagen = crear("img", "admin-producto-img");
  imagen.src = dataUrl || "../assets/img/favicon.svg";
  imagen.alt = "";
  imagen.width = 74;
  imagen.height = 74;
  imagen.loading = "lazy";

  const info = crear("div", "admin-producto-info");
  info.append(crear("h3", "admin-producto-nombre", producto.nombre ?? producto.slug));

  const presentaciones = producto.presentaciones ?? [];
  const meta = `${producto.categoria ?? "Sin categoría"} · Desde ${formatearPrecio(precioMinimo(producto), producto.moneda ?? "MXN")} · ${
    presentaciones.length
  } ${presentaciones.length === 1 ? "presentación" : "presentaciones"}`;
  info.append(crear("p", "admin-producto-meta", meta));

  const badges = crear("div", "admin-producto-badges");
  badges.append(crear("span", `badge-admin ${producto.activo ? "badge-activo" : "badge-inactivo"}`, producto.activo ? "Activo" : "Inactivo"));
  if (producto.destacado) badges.append(crear("span", "badge-admin badge-destacado", "Destacado"));
  info.append(badges);

  const acciones = crear("div", "admin-producto-acciones");
  const btnEditar = crear("button", "btn btn-admin-outline");
  btnEditar.type = "button";
  btnEditar.append(crearIcono("bi-pencil"), document.createTextNode("Editar"));
  btnEditar.setAttribute("aria-label", `Editar ${producto.nombre}`);
  btnEditar.addEventListener("click", () => abrirFormulario(producto));

  const btnEliminar = crear("button", "btn btn-admin-outline btn-peligro");
  btnEliminar.type = "button";
  btnEliminar.append(crearIcono("bi-trash"), document.createTextNode("Eliminar"));
  btnEliminar.setAttribute("aria-label", `Eliminar ${producto.nombre}`);
  btnEliminar.addEventListener("click", () => abrirModalEliminar(producto));

  acciones.append(btnEditar, btnEliminar);
  fila.append(imagen, info, acciones);
  return fila;
}

function renderProductos() {
  const total = estado.productos.length;
  const activos = estado.productos.filter((producto) => producto.activo).length;
  refs.productosResumen.textContent =
    total === 0
      ? "Sin productos todavía"
      : `${total} ${total === 1 ? "producto" : "productos"} en el catálogo · ${activos} ${activos === 1 ? "activo" : "activos"}`;
  refs.productosVacio.hidden = total !== 0;
  refs.productosLista.hidden = total === 0;
  refs.productosLista.replaceChildren(...estado.productos.map(crearFilaProducto));
}

/* -------------------------------------------------------------------------- */
/* Formulario de producto                                                      */
/* -------------------------------------------------------------------------- */

function generarIdPresentacion() {
  const usados = new Set((estado.form?.presentaciones ?? []).map((presentacion) => presentacion.id));
  let id = "";
  do {
    estado.contadorPresentacion += 1;
    id = `pres-${estado.contadorPresentacion}`;
  } while (usados.has(id));
  return id;
}

function marcarSucio() {
  if (estado.form && estado.vista === "formulario") estado.form.sucio = true;
}

function actualizarBotonAgregarPresentacion() {
  refs.btnAgregarPresentacion.disabled = estado.form.presentaciones.length >= MAX_PRESENTACIONES;
}

function renderPresentaciones() {
  refs.presentacionesLista.replaceChildren();

  estado.form.presentaciones.forEach((presentacion, indice) => {
    const fragmento = refs.tplPresentacion.content.cloneNode(true);
    const nodo = fragmento.querySelector(".admin-presentacion");
    const etiquetas = nodo.querySelectorAll("label");
    const campos = {
      nombre: nodo.querySelector('[data-campo="nombre"]'),
      precio: nodo.querySelector('[data-campo="precio"]'),
      comparativo: nodo.querySelector('[data-campo="comparativo"]'),
    };

    Object.entries(campos).forEach(([clave, input]) => {
      input.id = `pres-${indice}-${clave}`;
    });
    etiquetas[0].htmlFor = campos.nombre.id;
    etiquetas[1].htmlFor = campos.precio.id;
    etiquetas[2].htmlFor = campos.comparativo.id;

    campos.nombre.value = presentacion.nombre ?? "";
    campos.precio.value = presentacion.precio ?? "";
    campos.comparativo.value = presentacion.comparativo ?? "";

    campos.nombre.addEventListener("input", () => {
      presentacion.nombre = campos.nombre.value;
      marcarSucio();
    });
    campos.precio.addEventListener("input", () => {
      presentacion.precio = campos.precio.value;
      marcarSucio();
    });
    campos.comparativo.addEventListener("input", () => {
      presentacion.comparativo = campos.comparativo.value;
      marcarSucio();
    });

    const botonQuitar = nodo.querySelector('[data-accion="quitar-presentacion"]');
    botonQuitar.disabled = estado.form.presentaciones.length <= 1;
    botonQuitar.setAttribute("aria-label", `Quitar presentación ${indice + 1}`);
    botonQuitar.addEventListener("click", () => {
      if (estado.form.presentaciones.length <= 1) return;
      estado.form.presentaciones.splice(indice, 1);
      renderPresentaciones();
      marcarSucio();
    });

    refs.presentacionesLista.append(nodo);
  });

  actualizarBotonAgregarPresentacion();
}

function renderImagenes() {
  refs.imagenesLista.replaceChildren();

  const agregar = (imagen, tipo, indice) => {
    const fragmento = refs.tplImagen.content.cloneNode(true);
    const nodo = fragmento.querySelector(".admin-imagen");
    const img = nodo.querySelector("img");
    img.src = imagen.dataUrl || "../assets/img/favicon.svg";
    img.alt = "";
    img.width = 84;
    img.height = 84;

    const label = nodo.querySelector("label");
    const inputAlt = nodo.querySelector('[data-campo="alt"]');
    inputAlt.id = `img-${tipo}-${indice}-alt`;
    label.htmlFor = inputAlt.id;
    inputAlt.value = imagen.alt ?? "";
    inputAlt.addEventListener("input", () => {
      imagen.alt = inputAlt.value;
      marcarSucio();
    });

    const meta = nodo.querySelector(".admin-imagen-meta");
    if (tipo === "existente") {
      const esSvg = imagen.archivo.toLowerCase().endsWith(".svg");
      meta.textContent = `Imagen actual · ${imagen.archivo}${esSvg ? " · SVG de prueba (puedes conservarlo o quitarlo)" : ""}`;
    } else {
      meta.textContent = `Nueva · ${imagen.archivo} · ${formatearPeso(imagen.bytes ?? 0)}`;
    }

    const botonQuitar = nodo.querySelector('[data-accion="quitar-imagen"]');
    botonQuitar.setAttribute("aria-label", `Quitar imagen ${imagen.archivo}`);
    botonQuitar.addEventListener("click", () => {
      if (tipo === "existente") {
        estado.form.imagenesExistentes.splice(indice, 1);
        if (!estado.form.imagenesEliminar.includes(imagen.archivo)) {
          estado.form.imagenesEliminar.push(imagen.archivo);
        }
      } else {
        estado.form.imagenesNuevas.splice(indice, 1);
      }
      renderImagenes();
      marcarSucio();
    });

    refs.imagenesLista.append(nodo);
  };

  estado.form.imagenesExistentes.forEach((imagen, indice) => agregar(imagen, "existente", indice));
  estado.form.imagenesNuevas.forEach((imagen, indice) => agregar(imagen, "nueva", indice));

  refs.imagenesVacio.hidden = estado.form.imagenesExistentes.length + estado.form.imagenesNuevas.length !== 0;
}

function actualizarDatalistCategorias() {
  const categorias = [...new Set(estado.productos.map((producto) => producto.categoria).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), "es"),
  );
  refs.categoriasLista.replaceChildren(
    ...categorias.map((categoria) => {
      const opcion = document.createElement("option");
      opcion.value = categoria;
      return opcion;
    }),
  );
}

function abrirFormulario(producto = null) {
  const esNuevo = !producto;
  const existentes = (producto?.imagenes ?? []).map((imagen) => {
    const encontrada = (estado.imagenes[producto.slug] ?? []).find((item) => item.archivo === imagen.archivo);
    return {
      archivo: imagen.archivo,
      alt: imagen.alt ?? "",
      dataUrl: encontrada?.dataUrl ?? "",
    };
  });

  const presentaciones =
    producto && Array.isArray(producto.presentaciones) && producto.presentaciones.length > 0
      ? producto.presentaciones.map((presentacion) => ({
          id: presentacion.id,
          nombre: presentacion.nombre ?? "",
          precio: String(presentacion.precio ?? ""),
          comparativo:
            presentacion.precio_comparativo === null || presentacion.precio_comparativo === undefined
              ? ""
              : String(presentacion.precio_comparativo),
        }))
      : [];

  estado.form = {
    esNuevo,
    slugOriginal: producto?.slug ?? null,
    sucio: false,
    guardando: false,
    procesandoImagenes: false,
    slugTocado: !esNuevo,
    imagenesExistentes: existentes,
    imagenesNuevas: [],
    imagenesEliminar: [],
    presentaciones,
  };

  if (estado.form.presentaciones.length === 0) {
    estado.form.presentaciones.push({ id: generarIdPresentacion(), nombre: "", precio: "", comparativo: "" });
  }

  refs.formTitulo.textContent = esNuevo ? "Nuevo producto" : "Editar producto";
  refs.formProducto.reset();
  ocultarAlerta(refs.formErrores);
  refs.imagenesProgreso.textContent = "";
  refs.imagenesProgreso.classList.remove("text-danger");
  refs.inputImagenes.value = "";
  refs.inputImagenes.disabled = false;

  refs.prodNombre.value = producto?.nombre ?? "";
  refs.prodSlug.value = producto?.slug ?? "";
  refs.prodSlug.readOnly = !esNuevo;
  refs.prodSlugAyuda.textContent = esNuevo
    ? "Se genera desde el nombre. Solo minúsculas, números y guiones; no se puede cambiar después de crear el producto."
    : "El slug no se puede cambiar después de crear el producto.";
  refs.prodCategoria.value = producto?.categoria ?? "";
  refs.prodDescripcionCorta.value = producto?.descripcion_corta ?? "";
  refs.prodDescripcion.value = producto?.descripcion ?? "";
  refs.prodEtiquetas.value = (producto?.etiquetas ?? []).join(", ");
  refs.prodActivo.checked = producto ? Boolean(producto.activo) : true;
  refs.prodDestacado.checked = Boolean(producto?.destacado);
  refs.prodOrden.value = String(producto?.orden ?? 0);

  actualizarDatalistCategorias();
  renderPresentaciones();
  renderImagenes();

  estado.form.sucio = false;
  activarVista("formulario");
  refs.prodNombre.focus();
}

function leerProductoFormulario() {
  const aNumero = (valor) => {
    const texto = String(valor ?? "").trim();
    if (texto === "") return null;
    const numero = Number(texto.replace(",", "."));
    return Number.isFinite(numero) ? numero : null;
  };

  const presentaciones = estado.form.presentaciones.map((presentacion) => ({
    id: presentacion.id,
    nombre: String(presentacion.nombre ?? "").trim(),
    precio: aNumero(presentacion.precio),
    precio_comparativo: aNumero(presentacion.comparativo),
  }));

  const imagenes = [...estado.form.imagenesExistentes, ...estado.form.imagenesNuevas].map((imagen) => ({
    archivo: imagen.archivo,
    alt: String(imagen.alt ?? "").trim(),
  }));

  const etiquetas = refs.prodEtiquetas.value
    .split(",")
    .map((etiqueta) => etiqueta.trim())
    .filter(Boolean);

  const orden = aNumero(refs.prodOrden.value);

  const producto = {
    version_esquema: VERSION_ESQUEMA,
    slug: refs.prodSlug.value.trim(),
    nombre: refs.prodNombre.value.trim(),
    categoria: refs.prodCategoria.value.trim(),
    descripcion_corta: refs.prodDescripcionCorta.value.trim(),
    descripcion: refs.prodDescripcion.value.trim(),
    moneda: "MXN",
    presentaciones,
    imagenes,
    etiquetas,
    destacado: refs.prodDestacado.checked,
    activo: refs.prodActivo.checked,
    orden: Number.isInteger(orden) ? orden : null,
    actualizado_en: new Date().toISOString(),
  };

  return {
    producto,
    imagenesEliminadas: [...estado.form.imagenesEliminar],
    nombresNuevos: estado.form.imagenesNuevas.map((imagen) => imagen.archivo),
  };
}

async function procesarArchivos(archivos) {
  if (!estado.form || estado.form.procesandoImagenes || archivos.length === 0) return;
  estado.form.procesandoImagenes = true;
  refs.inputImagenes.disabled = true;
  const errores = [];
  let agregadas = 0;

  try {
    for (const archivo of archivos) {
      const total = estado.form.imagenesExistentes.length + estado.form.imagenesNuevas.length;
      if (total >= MAX_IMAGENES) {
        errores.push(`Máximo ${MAX_IMAGENES} imágenes por producto.`);
        break;
      }
      refs.imagenesProgreso.classList.remove("text-danger");
      refs.imagenesProgreso.textContent = `Procesando ${archivo.name}…`;
      try {
        const resultado = await convertirAWebp(archivo);
        const usados = new Set([
          ...estado.form.imagenesExistentes.map((imagen) => imagen.archivo),
          ...estado.form.imagenesNuevas.map((imagen) => imagen.archivo),
          ...estado.form.imagenesEliminar,
        ]);
        const nombreArchivo = siguienteNombreImagen(usados);
        const baseAlt = refs.prodNombre.value.trim() || "Producto";
        const alt = `${baseAlt}: ${archivo.name.replace(/\.[^.]+$/, "")}`.slice(0, 160);
        estado.form.imagenesNuevas.push({
          archivo: nombreArchivo,
          alt,
          dataUrl: resultado.dataUrl,
          base64: resultado.base64,
          bytes: resultado.bytes,
        });
        agregadas += 1;
        renderImagenes();
      } catch (error) {
        errores.push(mensajeDeError(error));
      }
    }
  } finally {
    estado.form.procesandoImagenes = false;
    refs.inputImagenes.disabled = false;
    refs.inputImagenes.value = "";
    refs.imagenesProgreso.textContent = errores.length > 0 ? errores.join(" ") : "";
    refs.imagenesProgreso.classList.toggle("text-danger", errores.length > 0);
    if (agregadas > 0) marcarSucio();
  }
}

async function guardarProducto(evento) {
  evento.preventDefault();
  if (!estado.form || estado.form.guardando) return;
  ocultarAlerta(refs.formErrores);

  if (estado.form.procesandoImagenes) {
    pintarAlerta(refs.formErrores, "Espera a que terminen de procesarse las imágenes antes de guardar.");
    refs.formErrores.focus();
    return;
  }

  const { producto, imagenesEliminadas, nombresNuevos } = leerProductoFormulario();
  const errores = validarProductoCliente(producto, {
    imagenesEliminadas,
    imagenesNuevas: nombresNuevos,
  });

  if (estado.form.esNuevo && RE_SLUG.test(producto.slug) && estado.productos.some((p) => p.slug === producto.slug)) {
    errores.unshift("Ya existe un producto con ese slug. Elige otro.");
  }

  if (errores.length > 0) {
    pintarAlerta(refs.formErrores, "Revisa estos puntos antes de guardar:", errores);
    refs.formErrores.focus();
    return;
  }

  estado.form.guardando = true;
  bloquearBoton(refs.btnGuardarProducto, refs.btnGuardarTexto, true, "Guardando…");

  try {
    const resultado = await estado.backend.guardarProducto({
      producto,
      imagenesNuevas: estado.form.imagenesNuevas.map(({ archivo, base64 }) => ({ archivo, base64 })),
      imagenesEliminar: estado.form.imagenesEliminar,
      esNuevo: estado.form.esNuevo,
    });

    estado.form.sucio = false;
    let falloCarga = false;
    try {
      await cargarDatos();
    } catch (errorCarga) {
      console.error("No se pudo recargar el catálogo después de guardar:", errorCarga);
      falloCarga = true;
    }

    estado.form = null;
    ocultarAlerta(refs.formErrores);
    activarVista("productos", { conservarAviso: true });
    renderProductos();
    mostrarAviso(
      falloCarga ? "info" : "exito",
      falloCarga
        ? `${resultado.mensaje ?? "Producto guardado."} No se pudo recargar la lista; recarga la página para verla.`
        : resultado.mensaje ?? "Producto guardado.",
      !falloCarga && resultado.commitUrl
        ? { href: resultado.commitUrl, texto: "Ver commit en GitHub" }
        : null,
    );
  } catch (error) {
    pintarAlerta(refs.formErrores, mensajeDeError(error), erroresDeError(error));
    refs.formErrores.focus();
  } finally {
    bloquearBoton(refs.btnGuardarProducto, refs.btnGuardarTexto, false, "Guardar y publicar");
    if (estado.form) estado.form.guardando = false;
  }
}

/* -------------------------------------------------------------------------- */
/* Eliminar producto                                                           */
/* -------------------------------------------------------------------------- */

function abrirModalEliminar(producto) {
  estado.eliminarSlug = producto.slug;
  refs.eliminarNombre.textContent = producto.nombre ?? producto.slug;
  refs.eliminarRuta.textContent = `productos/${producto.slug}/`;
  // Se habilita cuando el modal termina de abrirse (shown.bs.modal): así una
  // confirmación durante la animación no puede dejar el modal atascado.
  refs.btnConfirmarEliminar.disabled = true;
  refs.btnConfirmarEliminarTexto.textContent = "Eliminar producto";
  window.bootstrap.Modal.getOrCreateInstance(refs.modalEliminar).show();
}

async function confirmarEliminar() {
  const slug = estado.eliminarSlug;
  if (!slug || refs.btnConfirmarEliminar.disabled) return;
  refs.btnConfirmarEliminar.disabled = true;
  refs.btnConfirmarEliminarTexto.textContent = "Eliminando…";
  const modal = window.bootstrap.Modal.getOrCreateInstance(refs.modalEliminar);

  try {
    const resultado = await estado.backend.eliminarProducto(slug);
    modal.hide();
    estado.eliminarSlug = null;
    await cargarDatos();
    renderProductos();
    mostrarAviso(
      "exito",
      resultado.mensaje ?? "Producto eliminado.",
      resultado.commitUrl ? { href: resultado.commitUrl, texto: "Ver commit en GitHub" } : null,
    );
  } catch (error) {
    modal.hide();
    estado.eliminarSlug = null;
    mostrarAviso("error", mensajeDeError(error));
  } finally {
    refs.btnConfirmarEliminarTexto.textContent = "Eliminar producto";
  }
}

/* -------------------------------------------------------------------------- */
/* Configuración                                                               */
/* -------------------------------------------------------------------------- */

function llenarFormConfig() {
  if (!estado.config) return;
  const tienda = estado.config.tienda ?? {};
  const hero = estado.config.hero ?? {};
  const seo = estado.config.seo ?? {};
  const pie = estado.config.pie ?? {};

  refs.cfgNombre.value = tienda.nombre ?? "";
  refs.cfgWhatsapp.value = tienda.whatsapp ?? "";
  refs.cfgHorario.value = tienda.horario ?? "";
  refs.cfgMensaje.value = tienda.whatsapp_mensaje ?? "";
  refs.cfgEnvios.value = tienda.envios ?? "";
  refs.cfgPago.value = tienda.pago ?? "";
  refs.cfgPie.value = pie.texto ?? "";
  refs.cfgHeroEtiqueta.value = hero.etiqueta ?? "";
  refs.cfgHeroTitulo.value = hero.titulo ?? "";
  refs.cfgHeroSubtitulo.value = hero.subtitulo ?? "";
  refs.cfgSeoTitulo.value = seo.titulo ?? "";
  refs.cfgSeoDescripcion.value = seo.descripcion ?? "";
}

function leerConfigFormulario() {
  const tienda = {
    nombre: refs.cfgNombre.value.trim(),
    moneda: "MXN",
    whatsapp: normalizarWhatsApp(refs.cfgWhatsapp.value),
    whatsapp_mensaje: refs.cfgMensaje.value.trim(),
  };
  const opcionales = [
    ["horario", refs.cfgHorario.value.trim()],
    ["envios", refs.cfgEnvios.value.trim()],
    ["pago", refs.cfgPago.value.trim()],
  ];
  for (const [clave, valor] of opcionales) {
    if (valor) tienda[clave] = valor;
  }

  const config = {
    version_esquema: VERSION_ESQUEMA,
    tienda,
    hero: {
      etiqueta: refs.cfgHeroEtiqueta.value.trim(),
      titulo: refs.cfgHeroTitulo.value.trim(),
      subtitulo: refs.cfgHeroSubtitulo.value.trim(),
    },
    seo: {
      titulo: refs.cfgSeoTitulo.value.trim(),
      descripcion: refs.cfgSeoDescripcion.value.trim(),
    },
  };

  const pieTexto = refs.cfgPie.value.trim();
  if (pieTexto) config.pie = { texto: pieTexto };

  return config;
}

async function guardarConfig(evento) {
  evento.preventDefault();
  if (estado.configGuardando) return;
  ocultarAlerta(refs.configErrores);
  ocultarAviso();

  const config = leerConfigFormulario();
  const errores = validarConfig(config);
  if (errores.length > 0) {
    pintarAlerta(refs.configErrores, "Revisa estos puntos antes de guardar:", errores);
    refs.configErrores.focus();
    return;
  }

  estado.configGuardando = true;
  bloquearBoton(refs.btnGuardarConfig, refs.btnGuardarConfigTexto, true, "Guardando…");

  try {
    const resultado = await estado.backend.guardarConfig(config);
    estado.config = config;
    try {
      await cargarDatos();
    } catch (errorCarga) {
      console.error("No se pudo recargar el catálogo después de guardar la configuración:", errorCarga);
    }
    llenarFormConfig();
    mostrarAviso(
      "exito",
      resultado.mensaje ?? "Configuración guardada.",
      resultado.commitUrl ? { href: resultado.commitUrl, texto: "Ver commit en GitHub" } : null,
    );
  } catch (error) {
    pintarAlerta(refs.configErrores, mensajeDeError(error), erroresDeError(error));
    refs.configErrores.focus();
  } finally {
    estado.configGuardando = false;
    bloquearBoton(refs.btnGuardarConfig, refs.btnGuardarConfigTexto, false, "Guardar configuración");
  }
}

/* -------------------------------------------------------------------------- */
/* Eventos                                                                     */
/* -------------------------------------------------------------------------- */

function registrarEventos() {
  refs.btnReintentar.addEventListener("click", () => window.location.reload());

  refs.formLogin.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (refs.btnConectar.disabled) return;
    await conectarGitHub(refs.inputToken.value, { silencioso: false });
  });
  refs.inputToken.addEventListener("input", () => ocultarAlerta(refs.loginError));

  refs.btnSalir.addEventListener("click", cerrarSesion);

  for (const tab of refs.tabs) {
    tab.addEventListener("click", () => {
      const destino = tab.dataset.vista;
      if (estado.vista === destino) {
        window.scrollTo({ top: 0, behavior: "auto" });
        return;
      }
      solicitarVista(destino);
    });
  }

  refs.btnNuevoProducto.addEventListener("click", () => abrirFormulario(null));
  refs.btnCancelarForm.addEventListener("click", () => solicitarVista("productos"));
  refs.btnCancelarForm2.addEventListener("click", () => solicitarVista("productos"));

  refs.formProducto.addEventListener("submit", guardarProducto);
  refs.formProducto.addEventListener("input", (evento) => {
    if (evento.target === refs.inputImagenes) return;
    marcarSucio();
  });
  refs.formProducto.addEventListener("change", (evento) => {
    if (evento.target === refs.inputImagenes) return;
    marcarSucio();
  });

  refs.prodNombre.addEventListener("input", () => {
    if (!estado.form || !estado.form.esNuevo || estado.form.slugTocado) return;
    refs.prodSlug.value = slugificar(refs.prodNombre.value);
  });
  refs.prodSlug.addEventListener("input", () => {
    if (estado.form) estado.form.slugTocado = true;
  });

  refs.btnAgregarPresentacion.addEventListener("click", () => {
    if (!estado.form || estado.form.presentaciones.length >= MAX_PRESENTACIONES) return;
    estado.form.presentaciones.push({ id: generarIdPresentacion(), nombre: "", precio: "", comparativo: "" });
    renderPresentaciones();
    marcarSucio();
    const ultima = refs.presentacionesLista.querySelector(".admin-presentacion:last-child input");
    ultima?.focus();
  });

  refs.inputImagenes.addEventListener("change", async () => {
    const archivos = refs.inputImagenes.files ? [...refs.inputImagenes.files] : [];
    try {
      await procesarArchivos(archivos);
    } catch (error) {
      estado.form && (estado.form.procesandoImagenes = false);
      refs.inputImagenes.disabled = false;
      refs.imagenesProgreso.textContent = mensajeDeError(error);
      refs.imagenesProgreso.classList.add("text-danger");
    }
  });

  refs.btnConfirmarEliminar.addEventListener("click", confirmarEliminar);
  refs.modalEliminar.addEventListener("shown.bs.modal", () => {
    refs.btnConfirmarEliminar.disabled = false;
  });
  refs.modalEliminar.addEventListener("hidden.bs.modal", () => {
    estado.eliminarSlug = null;
    refs.btnConfirmarEliminar.disabled = true;
    refs.btnConfirmarEliminarTexto.textContent = "Eliminar producto";
  });

  refs.formConfig.addEventListener("submit", guardarConfig);
}

registrarEventos();
iniciar().catch((error) => {
  console.error(error);
  mostrarErrorFatal(mensajeDeError(error));
});
