/**
 * Formato de valores para la interfaz (es-MX).
 */
export function formatearPrecio(valor, moneda = "MXN") {
  const numero = new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: Number.isInteger(valor) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(valor);
  return `$${numero} ${moneda}`;
}

export function anioActual() {
  return new Date().getFullYear();
}
