// Partes puras del envío de recibos (sin navegador), para poder probarlas.

// Número de WhatsApp de Uruguay: solo dígitos y sin el 0 inicial (099123456 -> 99123456).
export const telefonoWhatsApp = (telefono) => {
  let digitos = String(telefono || '').replace(/[^0-9]/g, '');
  if (digitos.startsWith('0')) digitos = digitos.slice(1);
  return digitos;
};

// Texto que acompaña al PDF cuando se envía por WhatsApp.
export const mensajeRecibo = (nombre, datos) => {
  const vehiculo = [datos.vehiculo.marca, datos.vehiculo.modelo].filter(Boolean).join(' ');
  const matricula = datos.vehiculo.matricula ? ` - ${datos.vehiculo.matricula}` : '';
  const saludo = nombre ? `Estimado/a ${nombre},` : 'Estimado/a cliente,';
  const final = datos.estado === 'final' ? ' Con este pago su financiación queda finalizada.' : '';
  return `${saludo} le enviamos el recibo de pago de su cuota N.º ${datos.cuota.numero} de ${datos.cuota.total} (${vehiculo}${matricula}).${final} Saludos cordiales, RV Automóviles.`;
};
