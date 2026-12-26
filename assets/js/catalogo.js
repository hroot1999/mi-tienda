import { anioActual } from "./formato.js";
import { $, aplicarConfig, asignarTexto, obtenerJson } from "./tienda.js";
import { crearTarjetaProducto } from "./tarjeta-producto.js";
import {
  CLAVE_CARRITO,
  actualizarContadoresCarrito,
  podarCarrito,
} from "./carrito.js";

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

function renderizarProductos() {
  const productos =
    estado.categoriaActiva === "Todas"
      ? estado.productos
      : estado.productos.filter((producto) => producto.categoria === estado.categoriaActiva);

  dom.grid.replaceChildren(
    ...productos.map((producto) => crearTarjetaProducto(producto, estado.config)),
  );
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
  actualizarContadoresCarrito();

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

  // Descarta líneas de productos que ya no están activos y refresca el contador.
  podarCarrito(estado.productos);
  actualizarContadoresCarrito();

  window.addEventListener("storage", (evento) => {
    if (evento.key === CLAVE_CARRITO || evento.key === null) {
      podarCarrito(estado.productos);
      actualizarContadoresCarrito();
    }
  });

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
