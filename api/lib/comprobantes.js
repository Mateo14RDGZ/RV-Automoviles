// Ayudas para los comprobantes de pago (archivos que suben los clientes).
const INCLUIR_PAGO = { pago: { include: { auto: { include: { cliente: true } } } } };

// Todos los campos salvo archivoUrl: el contenido del archivo es lo más pesado de cada comprobante.
const CAMPOS_SIN_ARCHIVO = {
  id: true,
  pagoId: true,
  numeroCuenta: true,
  estado: true,
  visto: true,
  notas: true,
  createdAt: true,
  updatedAt: true
};

// Por defecto devuelve el comprobante completo (como siempre); con sinArchivo omite el contenido.
const opcionesConsulta = (sinArchivo) =>
  sinArchivo
    ? { select: { ...CAMPOS_SIN_ARCHIVO, ...INCLUIR_PAGO } }
    : { include: INCLUIR_PAGO };

const EXTENSIONES = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };

// Detecta el tipo real por los primeros bytes; si no se reconoce, usa el declarado cuando es válido.
const detectarTipo = (buffer, declarado) => {
  if (buffer.length >= 4 && buffer.slice(0, 4).toString('latin1') === '%PDF') return 'application/pdf';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer.slice(1, 4).toString('latin1') === 'PNG') return 'image/png';
  const normalizado = String(declarado || '').toLowerCase();
  if (normalizado.includes('pdf')) return 'application/pdf';
  if (normalizado === 'image/jpg' || normalizado === 'image/jpeg') return 'image/jpeg';
  if (normalizado === 'image/png') return 'image/png';
  return null;
};

// Convierte el archivo guardado ("data:<tipo>;base64,<datos>") en bytes listos para enviar.
const decodificarArchivo = (dataUrl) => {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const coma = dataUrl.indexOf(',');
  if (coma === -1) return null;
  const partes = dataUrl.slice(5, coma).split(';');
  if (!partes.includes('base64')) return null;

  const buffer = Buffer.from(dataUrl.slice(coma + 1), 'base64');
  if (buffer.length === 0) return null;

  const tipo = detectarTipo(buffer, partes[0]);
  return {
    buffer,
    tipo: tipo || 'application/octet-stream',
    extension: tipo ? EXTENSIONES[tipo] : 'bin',
    mostrableEnPantalla: Boolean(tipo)
  };
};

module.exports = { opcionesConsulta, decodificarArchivo, detectarTipo, CAMPOS_SIN_ARCHIVO, INCLUIR_PAGO };
