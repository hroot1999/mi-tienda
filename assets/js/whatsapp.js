/**
 * Utilidades para normalizar el número y armar enlaces wa.me codificados.
 */
export function normalizarWhatsApp(valor) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  if (digitos.length === 10) return `52${digitos}`;
  return digitos;
}

export function esWhatsAppValido(valor) {
  return /^52\d{10}$/.test(normalizarWhatsApp(valor));
}

export function construirEnlaceWhatsApp(numero, mensaje) {
  const normalizado = normalizarWhatsApp(numero);
  if (!/^52\d{10}$/.test(normalizado)) {
    throw new Error("El número de WhatsApp configurado no es válido.");
  }
  return `https://wa.me/${normalizado}?text=${encodeURIComponent(String(mensaje ?? ""))}`;
}

export function formatearTelefonoWhatsApp(numero) {
  const normalizado = normalizarWhatsApp(numero);
  if (!/^52\d{10}$/.test(normalizado)) return "";
  const local = normalizado.slice(2);
  return `+52 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}
