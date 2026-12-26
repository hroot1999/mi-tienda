import { anioActual, formatearPrecio } from "./formato.js";
import { construirEnlaceWhatsApp, formatearTelefonoWhatsApp, esWhatsAppValido } from "./whatsapp.js";

const $ = (selector, raiz = document) => raiz.querySelector(selector);
const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

const estado = {
  config: null,
  productos: [],
  categoriaActiva: "Todas",
};

const dom = {
  grid: $("#catalogo-grid"),
  estado: $("#catalogo-estado"),
  filtros: $("#catalogo-filtros"),
  conteo: $("#catalogo-conteo"),
};

async function obtenerJson(url) {
  const respuesta = await fetch(url, { cache: "no-store" });
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${url} (HTTP ${respuesta.status}).`);
  }
  return respuesta.json();
}

function asignarTexto(selector, valor) {
  for (const elemento of $$(selector)) {
    if (typeof valor === "string" && valor.trim() !== "") {
      elemento.textContent = valor;
    }
  }
}

function aplicarConfig(config) {
  const tienda = config.tienda ?? {};
  asignarTexto('[data-cfg="tienda.nombre"]', tienda.nombre);
  asignarTexto('[data-cfg="tienda.envios"]', tienda.envios);
  asignarTexto('[data-cfg="tienda.pago"]', tienda.pago);
  asignarTexto('[data-cfg="tienda.horario"]', tienda.horario);
  asignarTexto('[data-cfg="pie.texto"]', config.pie?.texto);
  asignarTexto('[data-cfg="tienda.whatsapp"]', formatearTelefonoWhatsApp(tienda.whatsapp));

  asignarTexto("#hero-etiqueta", config.hero?.etiqueta);
  asignarTexto("#hero-titulo", config.hero?.titulo);
  asignarTexto("#hero-subtitulo", config.hero?.subtitulo);

  if (config.seo?.titulo) document.title = config.seo.titulo;
  const metaDescripcion = $('meta[name="description"]');
  if (metaDescripcion && config.seo?.descripcion) {
    metaDescripcion.setAttribute("content", config.seo.descripcion);
  }

  if (!esWhatsAppValido(tienda.whatsapp)) {
    throw new Error("El número de WhatsApp de data/config.json no es válido.");
  }

  for (const enlace of $$("a[data-wa]")) {
    const mensaje = enlace.dataset.waMensaje || tienda.whatsapp_mensaje || "";
    enlace.href = construirEnlaceWhatsApp(tienda.whatsapp, mensaje);
    enlace.hidden = false;
  }
}

function mensajeParaProducto(producto) {
  if (producto.presentaciones.length === 1) {
    const presentacion = producto.presentaciones[0];
    const precio = formatearPrecio(presentacion.precio, producto.moneda);
    return `Hola, quiero pedir: ${producto.nombre} — ${presentacion.nombre} (${precio}). ¿Me confirmas disponibilidad y envío?`;
  }
  return `Hola, quiero información sobre: ${producto.nombre}. ¿Me ayudas a elegir la presentación?`;
}

function crearEtiqueta(texto, clase) {
  const span = document.createElement("span");
  span.className = clase;
  span.textContent = texto;
  return span;
}

function crearTarjeta(producto) {
  const columna = document.createElement("div");
  columna.className = "col";

  const articulo = document.createElement("article");
  articulo.className = "card producto-card h-100";
  articulo.setAttribute("aria-labelledby", `producto-${producto.slug}`);

  const figura = document.createElement("div");
  figura.className = "producto-imagen";

  const imagen = document.createElement("img");
  imagen.src = producto.imagen_principal;
  imagen.alt = producto.imagenes?.[0]?.alt ?? producto.nombre;
  imagen.width = 640;
  imagen.height = 640;
  imagen.loading = "lazy";
  imagen.decoding = "async";
  figura.append(imagen);

  if (Array.isArray(producto.etiquetas) && producto.etiquetas.length > 0) {
    figura.append(crearEtiqueta(producto.etiquetas[0], "producto-etiqueta"));
  }

  const cuerpo = document.createElement("div");
  cuerpo.className = "card-body producto-cuerpo";

  const categoria = document.createElement("p");
  categoria.className = "producto-categoria";
  categoria.textContent = producto.categoria;

  const titulo = document.createElement("h3");
  titulo.className = "producto-titulo";
  titulo.id = `producto-${producto.slug}`;
  titulo.textContent = producto.nombre;

  const descripcion = document.createElement("p");
  descripcion.className = "producto-descripcion";
  descripcion.textContent = producto.descripcion_corta;

  const precios = document.createElement("div");
  precios.className = "producto-precios";

  const precio = document.createElement("span");
  precio.className = "producto-precio";
  const prefijo = producto.tiene_multiples_presentaciones ? "Desde " : "";
  precio.textContent = `${prefijo}${formatearPrecio(producto.precio_desde, producto.moneda)}`;

  precios.append(precio);

  if (Number.isInteger(producto.precio_comparativo_desde)) {
    const comparativo = document.createElement("span");
    comparativo.className = "producto-precio-anterior";
    comparativo.textContent = formatearPrecio(producto.precio_comparativo_desde, producto.moneda);
    precios.append(comparativo);
  }

  if (Array.isArray(producto.etiquetas) && producto.etiquetas.length > 1) {
    const etiquetas = document.createElement("div");
    etiquetas.className = "producto-etiquetas";
    for (const texto of producto.etiquetas.slice(1, 3)) {
      etiquetas.append(crearEtiqueta(texto, "badge-etiqueta"));
    }
    cuerpo.append(categoria, titulo, descripcion, etiquetas, precios);
  } else {
    cuerpo.append(categoria, titulo, descripcion, precios);
  }

  const pie = document.createElement("div");
  pie.className = "card-footer producto-pie";

  const enlace = document.createElement("a");
  enlace.className = "btn btn-pedir w-100";
  enlace.target = "_blank";
  enlace.rel = "noopener noreferrer";
  enlace.href = construirEnlaceWhatsApp(estado.config.tienda.whatsapp, mensajeParaProducto(producto));
  enlace.setAttribute("aria-label", `Pedir ${producto.nombre} por WhatsApp`);

  const icono = document.createElement("i");
  icono.className = "bi bi-whatsapp";
  icono.setAttribute("aria-hidden", "true");
  enlace.append(icono, document.createTextNode(" Pedir por WhatsApp"));
  pie.append(enlace);

  articulo.append(figura, cuerpo, pie);
  columna.append(articulo);
  return columna;
}

function renderizarProductos() {
  const productos =
    estado.categoriaActiva === "Todas"
      ? estado.productos
      : estado.productos.filter((producto) => producto.categoria === estado.categoriaActiva);

  dom.grid.replaceChildren(...productos.map(crearTarjeta));
  dom.grid.hidden = productos.length === 0;

  if (dom.conteo) {
    const total = estado.productos.length;
    dom.conteo.textContent =
      total === 0
        ? "Sin productos publicados"
        : `${total} ${total === 1 ? "producto disponible" : "productos disponibles"}`;
  }
}

function renderizarFiltros() {
  if (!dom.filtros) return;
  const categorias = [...new Set(estado.productos.map((producto) => producto.categoria))];
  dom.filtros.replaceChildren();

  if (estado.productos.length === 0) {
    dom.filtros.hidden = true;
    return;
  }

  const opciones = ["Todas", ...categorias];
  for (const categoria of opciones) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "filtro-categoria";
    boton.textContent = categoria;
    boton.dataset.categoria = categoria;
    const activo = categoria === estado.categoriaActiva;
    boton.classList.toggle("is-active", activo);
    boton.setAttribute("aria-pressed", String(activo));
    boton.addEventListener("click", () => {
      estado.categoriaActiva = categoria;
      for (const otro of $$(".filtro-categoria", dom.filtros)) {
        const esActivo = otro.dataset.categoria === categoria;
        otro.classList.toggle("is-active", esActivo);
        otro.setAttribute("aria-pressed", String(esActivo));
      }
      renderizarProductos();
    });
    dom.filtros.append(boton);
  }
  dom.filtros.hidden = false;
}

function mostrarEstado(tipo, titulo, detalle = "") {
  dom.grid.hidden = true;
  dom.estado.replaceChildren();
  dom.estado.hidden = false;

  const contenedor = document.createElement("div");
  contenedor.className = `estado-caja estado-${tipo}`;

  if (tipo === "cargando") {
    const spinner = document.createElement("div");
    spinner.className = "spinner-border";
    spinner.setAttribute("role", "status");
    spinner.setAttribute("aria-label", "Cargando catálogo");
    contenedor.append(spinner);
  } else {
    const icono = document.createElement("i");
    icono.className = tipo === "error" ? "bi bi-wifi-off" : "bi bi-box-seam";
    icono.setAttribute("aria-hidden", "true");
    contenedor.append(icono);
  }

  const encabezado = document.createElement("p");
  encabezado.className = "estado-titulo";
  encabezado.textContent = titulo;
  contenedor.append(encabezado);

  if (detalle) {
    const texto = document.createElement("p");
    texto.className = "estado-detalle";
    texto.textContent = detalle;
    contenedor.append(texto);
  }

  if (tipo === "error") {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn btn-tc-outline";
    boton.textContent = "Intentar de nuevo";
    boton.addEventListener("click", () => window.location.reload());
    contenedor.append(boton);
  }

  dom.estado.append(contenedor);
}

async function iniciar() {
  mostrarEstado("cargando", "Cargando catálogo…");

  const [resultadoConfig, resultadoIndice] = await Promise.allSettled([
    obtenerJson("data/config.json"),
    obtenerJson("data/productos.json"),
  ]);

  if (resultadoConfig.status === "fulfilled") {
    try {
      estado.config = resultadoConfig.value;
      aplicarConfig(estado.config);
    } catch (error) {
      console.error("Configuración inválida:", error);
      mostrarEstado("error", "No pudimos preparar la tienda.", "Revisa la configuración o vuelve a intentarlo.");
      return;
    }
  } else {
    console.error("Error al cargar la configuración:", resultadoConfig.reason);
    mostrarEstado("error", "No pudimos preparar la tienda.", "Revisa tu conexión y vuelve a intentarlo.");
    return;
  }

  if (resultadoIndice.status !== "fulfilled") {
    console.error("Error al cargar el catálogo:", resultadoIndice.reason);
    mostrarEstado("error", "No pudimos cargar el catálogo.", "Revisa tu conexión y vuelve a intentarlo.");
    return;
  }

  estado.productos = Array.isArray(resultadoIndice.value.productos) ? resultadoIndice.value.productos : [];

  asignarTexto("[data-anio]", String(anioActual()));

  if (estado.productos.length === 0) {
    if (dom.filtros) dom.filtros.hidden = true;
    renderizarProductos();
    mostrarEstado("vacio", "Todavía no hay productos publicados.", "Vuelve pronto o escríbenos por WhatsApp para más información.");
    return;
  }

  dom.estado.hidden = true;
  dom.estado.replaceChildren();
  renderizarFiltros();
  renderizarProductos();
}

iniciar();
