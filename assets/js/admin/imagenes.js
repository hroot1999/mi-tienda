/**
 * Procesamiento de imágenes en el navegador: redimensiona a 1200 px y convierte a WebP
 * antes de subirlas, para mantener el catálogo ligero.
 */
export const MAX_IMAGEN_BYTES = 2 * 1024 * 1024;
export const MAX_ARCHIVO_ORIGINAL = 15 * 1024 * 1024;
const MAX_LADO = 1200;
const CALIDADES = [0.82, 0.7, 0.6, 0.5];

function blobADataUrl(blob) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(String(lector.result));
    lector.onerror = () => reject(new Error("No se pudo leer la imagen procesada."));
    lector.readAsDataURL(blob);
  });
}

function canvasABlob(canvas, calidad) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", calidad));
}

async function decodificar(file) {
  if ("createImageBitmap" in window) {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        fuente: bitmap,
        ancho: bitmap.width,
        alto: bitmap.height,
        liberar: () => bitmap.close?.(),
      };
    } catch {
      // Continúa con el método alternativo.
    }
  }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("No se pudo leer la imagen. Prueba con un JPG, PNG o WebP válido.");
  }
  return {
    fuente: img,
    ancho: img.naturalWidth,
    alto: img.naturalHeight,
    liberar: () => URL.revokeObjectURL(url),
  };
}

/**
 * @param {File} file
 * @returns {Promise<{dataUrl: string, base64: string, bytes: number, ancho: number, alto: number}>}
 */
export async function convertirAWebp(file) {
  if (!(file instanceof File)) throw new Error("Archivo inválido.");
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
    throw new Error(`"${file.name}": formato no permitido. Usa JPG, PNG o WebP.`);
  }
  if (file.size > MAX_ARCHIVO_ORIGINAL) {
    throw new Error(`"${file.name}": el archivo original supera 15 MB.`);
  }

  const imagen = await decodificar(file);
  try {
    if (!imagen.ancho || !imagen.alto) throw new Error(`"${file.name}": la imagen no tiene dimensiones válidas.`);
    const escala = Math.min(1, MAX_LADO / Math.max(imagen.ancho, imagen.alto));
    const ancho = Math.max(1, Math.round(imagen.ancho * escala));
    const alto = Math.max(1, Math.round(imagen.alto * escala));

    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("El navegador no permite procesar imágenes.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imagen.fuente, 0, 0, ancho, alto);

    let blob = null;
    for (const calidad of CALIDADES) {
      blob = await canvasABlob(canvas, calidad);
      if (blob && blob.size <= MAX_IMAGEN_BYTES) break;
    }
    if (!blob) throw new Error(`"${file.name}": no se pudo convertir a WebP.`);
    if (blob.size > MAX_IMAGEN_BYTES) {
      throw new Error(`"${file.name}": pesa ${(blob.size / 1024).toFixed(0)} KB incluso optimizada (máximo 2 MB).`);
    }

    const dataUrl = await blobADataUrl(blob);
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
    return { dataUrl, base64, bytes: blob.size, ancho, alto };
  } finally {
    imagen.liberar();
  }
}

export function formatearPeso(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Siguiente nombre disponible con formato 01.webp, 02.webp...
 */
export function siguienteNombreImagen(usados) {
  let maximo = 0;
  for (const nombre of usados) {
    const coincidencia = /^(\d+)\.(?:webp|jpe?g|png)$/i.exec(nombre);
    if (coincidencia) maximo = Math.max(maximo, Number(coincidencia[1]));
  }
  let numero = maximo + 1;
  let nombre = `${String(numero).padStart(2, "0")}.webp`;
  while (usados.has(nombre)) {
    numero += 1;
    nombre = `${String(numero).padStart(2, "0")}.webp`;
  }
  return nombre;
}
