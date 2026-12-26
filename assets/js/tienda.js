/**
 * Utilidades compartidas por la home y la página de producto:
 * carga de JSON, aplicación de la configuración y helpers de DOM.
 */
import {
  construirEnlaceWhatsApp,
  esWhatsAppValido,
  formatearTelefonoWhatsApp,
} from "./whatsapp.js";

export const $ = (selector, raiz = document) => raiz.querySelector(selector);
export const $$ = (selector, raiz = document) => [...raiz.querySelectorAll(selector)];

export async function obtenerJson(url) {
  const respuesta = await fetch(url, { cache: "no-store" });
  if (!respuesta.ok) {
    throw new Error(`No se pudo cargar ${url} (HTTP ${respuesta.status}).`);
  }
  return respuesta.json();
}

export function asignarTexto(selector, valor) {
  for (const elemento of $$(selector)) {
    if (typeof valor === "string" && valor.trim() !== "") {
      elemento.textContent = valor;
    }
  }
}

export function crearEtiqueta(texto, clase) {
  const span = document.createElement("span");
  span.className = clase;
  span.textContent = texto;
  return span;
}

export function recortarTexto(texto, maximo) {
  const limpio = String(texto ?? "").trim().replace(/\s+/g, " ");
  if (limpio.length <= maximo) return limpio;
  const corte = limpio.slice(0, maximo - 1);
  const ultimoEspacio = corte.lastIndexOf(" ");
  return `${(ultimoEspacio > maximo * 0.6 ? corte.slice(0, ultimoEspacio) : corte).trimEnd()}…`;
}

/**
 * Aplica la configuración de data/config.json a los elementos con [data-cfg],
 * los enlaces [data-wa], el hero (si existe en la página) y el SEO base.
 */
export function aplicarConfig(config) {
  const tienda = config?.tienda ?? {};
  asignarTexto('[data-cfg="tienda.nombre"]', tienda.nombre);
  asignarTexto('[data-cfg="tienda.envios"]', tienda.envios);
  asignarTexto('[data-cfg="tienda.pago"]', tienda.pago);
  asignarTexto('[data-cfg="tienda.horario"]', tienda.horario);
  asignarTexto('[data-cfg="pie.texto"]', config?.pie?.texto);
  asignarTexto('[data-cfg="tienda.whatsapp"]', formatearTelefonoWhatsApp(tienda.whatsapp));

  asignarTexto("#hero-etiqueta", config?.hero?.etiqueta);
  asignarTexto("#hero-titulo", config?.hero?.titulo);
  asignarTexto("#hero-subtitulo", config?.hero?.subtitulo);

  if (config?.seo?.titulo) document.title = config.seo.titulo;
  const metaDescripcion = $('meta[name="description"]');
  if (metaDescripcion && config?.seo?.descripcion) {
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
