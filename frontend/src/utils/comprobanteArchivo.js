// Preparación del archivo de un comprobante antes de subirlo.
// El servidor de Vercel rechaza pedidos de más de unos 4,5 MB, y el archivo crece un tercio al
// convertirlo a texto para enviarlo. Por eso el límite real es de 3 MB.
export const LIMITE_BYTES = 3 * 1024 * 1024;
const IMAGEN_LIVIANA_BYTES = 1.2 * 1024 * 1024;
const LADO_MAXIMO = 1800;

const esImagen = (file) => /^image\//.test(file.type) || /\.(jpe?g|png)$/i.test(file.name);

const cargarImagen = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    img.src = url;
  });

const canvasAJpeg = (canvas, calidad) =>
  new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', calidad));

// Reduce una foto pesada a JPEG de hasta 3 MB. Devuelve null si no logra que entre.
export const reducirImagen = async (file) => {
  const img = await cargarImagen(file);
  const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
  const ancho = Math.max(1, Math.round(img.naturalWidth * escala));
  const alto = Math.max(1, Math.round(img.naturalHeight * escala));

  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(img, 0, 0, ancho, alto);

  for (const calidad of [0.85, 0.7, 0.55]) {
    const blob = await canvasAJpeg(canvas, calidad);
    if (blob && blob.size <= LIMITE_BYTES) {
      const nombre = file.name.replace(/\.[^.]+$/, '') || 'comprobante';
      return new File([blob], `${nombre}.jpg`, { type: 'image/jpeg' });
    }
  }
  return null;
};

// Devuelve { archivo } listo para subir, o { error } con el motivo para mostrarle al usuario.
export const prepararComprobante = async (file) => {
  if (esImagen(file)) {
    if (file.size <= IMAGEN_LIVIANA_BYTES) return { archivo: file };
    try {
      const reducida = await reducirImagen(file);
      if (reducida && reducida.size < file.size) return { archivo: reducida };
    } catch (error) {
      console.error('No se pudo reducir la imagen:', error);
    }
    if (file.size <= LIMITE_BYTES) return { archivo: file };
    return { error: 'La imagen es demasiado pesada. Prueba con una captura de pantalla o una foto de menor calidad.' };
  }

  if (file.size > LIMITE_BYTES) {
    return { error: 'El PDF no debe exceder 3 MB. Si es una foto o una captura, súbela como imagen.' };
  }
  return { archivo: file };
};
