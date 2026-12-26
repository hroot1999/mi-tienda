/**
 * Reglas y armado del pedido contra entrega (COD).
 * Módulo sin dependencias del DOM para poder probarlo con Node.
 */
import { formatearPrecio } from "./formato.js";

export const ESTADOS_MX = [
  "Aguascalientes",
  "Baja California",
  "Baja California Sur",
  "Campeche",
  "Coahuila",
  "Colima",
  "Chiapas",
  "Chihuahua",
  "Ciudad de México",
  "Durango",
  "Guanajuato",
  "Guerrero",
  "Hidalgo",
  "Jalisco",
  "México",
  "Michoacán",
  "Morelos",
  "Nayarit",
  "Nuevo León",
  "Oaxaca",
  "Puebla",
  "Querétaro",
  "Quintana Roo",
  "San Luis Potosí",
  "Sinaloa",
  "Sonora",
  "Tabasco",
  "Tamaulipas",
  "Tlaxcala",
  "Veracruz",
  "Yucatán",
  "Zacatecas",
];

const RE_NOMBRE = /^[\p{L}.'-]+(?:\s+[\p{L}.'-]+)+$/u;
const RE_SOLO_DIGITOS = /^\d+$/;

function limpiarEspacios(valor) {
  return String(valor ?? "").trim().replace(/\s+/g, " ");
}

/** Deja solo los 10 dígitos nacionales; acepta +52, 52 o 521 como prefijo. */
export function normalizarTelefonoMx(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length === 13 && digitos.startsWith("521")) return digitos.slice(3);
  if (digitos.length === 12 && digitos.startsWith("52")) return digitos.slice(2);
  return digitos;
}

export function esTelefonoMxValido(valor) {
  return /^[2-9]\d{9}$/.test(normalizarTelefonoMx(valor));
}

/** Formato legible para el mensaje: 55 1234 5678. */
export function formatearTelefonoMx(valor) {
  const digitos = normalizarTelefonoMx(valor);
  if (!/^\d{10}$/.test(digitos)) return String(valor ?? "").trim();
  return `${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
}

export function normalizarDatosPedido(datos = {}) {
  const telefono = normalizarTelefonoMx(datos.telefono);
  return {
    nombre: limpiarEspacios(datos.nombre),
    telefono,
    codigoPostal: String(datos.codigoPostal ?? "").replace(/\D/g, ""),
    estado: limpiarEspacios(datos.estado),
    ciudad: limpiarEspacios(datos.ciudad),
    colonia: limpiarEspacios(datos.colonia),
    calle: limpiarEspacios(datos.calle),
    referencias: limpiarEspacios(datos.referencias),
  };
}

/**
 * Valida los datos de entrega. Devuelve { valido, errores, datos } donde
 * `errores` asocia el nombre del campo con un mensaje en español.
 */
export function validarDatosPedido(datos = {}) {
  const limpios = normalizarDatosPedido(datos);
  const errores = {};

  if (!limpios.nombre) {
    errores.nombre = "Escribe tu nombre completo.";
  } else if (limpios.nombre.length > 80) {
    errores.nombre = "El nombre no puede superar 80 caracteres.";
  } else if (!RE_NOMBRE.test(limpios.nombre)) {
    errores.nombre = "Escribe tu nombre y apellido usando solo letras y espacios.";
  }

  if (!limpios.telefono) {
    errores.telefono = "Escribe tu número de WhatsApp a 10 dígitos.";
  } else if (!esTelefonoMxValido(limpios.telefono)) {
    errores.telefono = "Escribe un teléfono de México a 10 dígitos (ej. 55 1234 5678).";
  }

  if (!limpios.codigoPostal) {
    errores.codigoPostal = "Escribe tu código postal.";
  } else {
    const numeroCp = Number(limpios.codigoPostal);
    if (!RE_SOLO_DIGITOS.test(limpios.codigoPostal) || limpios.codigoPostal.length !== 5 || numeroCp < 1000) {
      errores.codigoPostal = "El código postal debe tener 5 dígitos (ej. 54769).";
    }
  }

  if (!limpios.estado) {
    errores.estado = "Selecciona tu estado.";
  } else if (!ESTADOS_MX.includes(limpios.estado)) {
    errores.estado = "Selecciona un estado de la lista.";
  }

  if (!limpios.ciudad) {
    errores.ciudad = "Escribe tu ciudad o municipio.";
  } else if (limpios.ciudad.length < 2 || limpios.ciudad.length > 80) {
    errores.ciudad = "Revisa tu ciudad o municipio (2 a 80 caracteres).";
  }

  if (limpios.colonia && (limpios.colonia.length < 2 || limpios.colonia.length > 80)) {
    errores.colonia = "Revisa tu colonia (2 a 80 caracteres).";
  }

  if (!limpios.calle) {
    errores.calle = "Escribe tu calle y número.";
  } else if (limpios.calle.length < 5 || limpios.calle.length > 160) {
    errores.calle = "Incluye calle, número y datos útiles para ubicar tu domicilio (5 a 160 caracteres).";
  }

  if (!limpios.referencias) {
    errores.referencias =
      "Agrega referencias de entrega (entre calles, color de fachada o un punto de referencia).";
  } else if (limpios.referencias.length < 8 || limpios.referencias.length > 300) {
    errores.referencias =
      "Da un poco más de detalle en tus referencias (mínimo 8 caracteres, máximo 300).";
  }

  return { valido: Object.keys(errores).length === 0, errores, datos: limpios };
}

/**
 * Arma el texto del pedido que se envía por WhatsApp (con formato *negritas*).
 * No incluye costo de envío porque se confirma por chat.
 */
export function construirMensajePedido({ lineas, datos, config }) {
  const moneda = config?.tienda?.moneda ?? "MXN";
  const tienda = limpiarEspacios(config?.tienda?.nombre);
  const partes = [];

  partes.push(
    tienda
      ? `Hola, quiero hacer un pedido contra entrega en ${tienda}:`
      : "Hola, quiero hacer un pedido contra entrega:",
  );
  partes.push("");
  partes.push("*Productos:*");

  let total = 0;
  for (const linea of lineas) {
    const importe = linea.presentacion.precio * linea.cantidad;
    total += importe;
    partes.push(
      `• ${linea.cantidad} × ${linea.producto.nombre} — ${linea.presentacion.nombre}: ` +
        `${formatearPrecio(importe, moneda)} (${formatearPrecio(linea.presentacion.precio, moneda)} c/u)`,
    );
  }

  partes.push("");
  partes.push(`*Total de productos:* ${formatearPrecio(total, moneda)}`);
  partes.push("El costo de envío se confirma por WhatsApp según mi código postal.");
  partes.push("Pago: contra entrega, en efectivo al recibir.");
  partes.push("");
  partes.push("*Datos de entrega:*");
  partes.push(`• Nombre: ${datos.nombre}`);
  partes.push(`• Teléfono / WhatsApp: ${formatearTelefonoMx(datos.telefono)}`);
  partes.push(`• Código postal: ${datos.codigoPostal}`);
  partes.push(`• Estado: ${datos.estado}`);
  partes.push(`• Ciudad o municipio: ${datos.ciudad}`);
  if (datos.colonia) partes.push(`• Colonia: ${datos.colonia}`);
  partes.push(`• Calle y número: ${datos.calle}`);
  partes.push(`• Referencias: ${datos.referencias}`);
  partes.push("");
  partes.push("¿Me confirman disponibilidad, costo de envío y fecha de entrega? ¡Gracias!");

  return partes.join("\n");
}
