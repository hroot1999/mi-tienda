/**
 * Tarjeta de producto reutilizable (home y relacionados en el detalle).
 */
import { formatearPrecio } from "./formato.js";
import { crearEtiqueta } from "./tienda.js";
import { construirEnlaceWhatsApp } from "./whatsapp.js";

export function urlProducto(slug) {
  return `producto.html?slug=${encodeURIComponent(slug)}`;
}

export function mensajeParaProducto(producto) {
  if (producto.presentaciones.length === 1) {
    const presentacion = producto.presentaciones[0];
    const precio = formatearPrecio(presentacion.precio, producto.moneda);
    return `Hola, quiero pedir: ${producto.nombre} — ${presentacion.nombre} (${precio}). ¿Me confirmas disponibilidad y envío?`;
  }
  return `Hola, quiero información sobre: ${producto.nombre}. ¿Me ayudas a elegir la presentación?`;
}

export function crearTarjetaProducto(producto, config) {
  const url = urlProducto(producto.slug);
  const columna = document.createElement("div");
  columna.className = "col";

  const articulo = document.createElement("article");
  articulo.className = "card producto-card h-100";
  articulo.setAttribute("aria-labelledby", `producto-${producto.slug}`);

  const figura = document.createElement("div");
  figura.className = "producto-imagen";

  const enlaceImagen = document.createElement("a");
  enlaceImagen.className = "producto-imagen-enlace";
  enlaceImagen.href = url;
  enlaceImagen.tabIndex = -1;
  enlaceImagen.setAttribute("aria-hidden", "true");

  const imagen = document.createElement("img");
  imagen.src = producto.imagen_principal;
  imagen.alt = producto.imagenes?.[0]?.alt ?? producto.nombre;
  imagen.width = 640;
  imagen.height = 640;
  imagen.loading = "lazy";
  imagen.decoding = "async";
  enlaceImagen.append(imagen);
  figura.append(enlaceImagen);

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
  const enlaceTitulo = document.createElement("a");
  enlaceTitulo.href = url;
  enlaceTitulo.textContent = producto.nombre;
  titulo.append(enlaceTitulo);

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

  cuerpo.append(categoria, titulo, descripcion);

  if (Array.isArray(producto.etiquetas) && producto.etiquetas.length > 1) {
    const etiquetas = document.createElement("div");
    etiquetas.className = "producto-etiquetas";
    for (const texto of producto.etiquetas.slice(1, 3)) {
      etiquetas.append(crearEtiqueta(texto, "badge-etiqueta"));
    }
    cuerpo.append(etiquetas);
  }
  cuerpo.append(precios);

  const pie = document.createElement("div");
  pie.className = "card-footer producto-pie";

  const acciones = document.createElement("div");
  acciones.className = "producto-acciones";

  const verProducto = document.createElement("a");
  verProducto.className = "btn btn-pedir";
  verProducto.href = url;
  verProducto.setAttribute("aria-label", `Ver ${producto.nombre}`);
  const iconoVer = document.createElement("i");
  iconoVer.className = "bi bi-bag";
  iconoVer.setAttribute("aria-hidden", "true");
  verProducto.append(iconoVer, document.createTextNode("Ver producto"));

  const whatsapp = document.createElement("a");
  whatsapp.className = "btn-wa-icono";
  whatsapp.href = construirEnlaceWhatsApp(
    config.tienda.whatsapp,
    mensajeParaProducto(producto),
  );
  whatsapp.target = "_blank";
  whatsapp.rel = "noopener noreferrer";
  whatsapp.title = "Pedir por WhatsApp";
  whatsapp.setAttribute("aria-label", `Pedir ${producto.nombre} por WhatsApp`);
  const iconoWa = document.createElement("i");
  iconoWa.className = "bi bi-whatsapp";
  iconoWa.setAttribute("aria-hidden", "true");
  whatsapp.append(iconoWa);

  acciones.append(verProducto, whatsapp);
  pie.append(acciones);

  articulo.append(figura, cuerpo, pie);
  columna.append(articulo);
  return columna;
}
