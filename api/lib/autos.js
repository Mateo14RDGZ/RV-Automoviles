// Datos de un auto para actualizar: solo se incluyen los campos que vinieron en el pedido.
// Así una actualización parcial (por ejemplo, solo cambiar el cliente) no borra el resto.
const enviado = (valor) => valor !== undefined;

const armarDatosAuto = (body = {}) => {
  const data = {};

  if (enviado(body.marca)) data.marca = body.marca;
  if (enviado(body.modelo)) data.modelo = body.modelo;
  if (enviado(body.anio)) data.anio = parseInt(body.anio);
  if (enviado(body.matricula)) {
    const limpia = String(body.matricula ?? '').trim();
    data.matricula = limpia === '' ? '0km' : limpia;
  }
  if (enviado(body.precio)) data.precio = parseFloat(body.precio);
  if (enviado(body.estado)) data.estado = body.estado;
  if (enviado(body.clienteId)) data.clienteId = body.clienteId ? parseInt(body.clienteId) : null;

  if (enviado(body.kilometraje)) data.kilometraje = body.kilometraje ? parseInt(body.kilometraje) : null;
  if (enviado(body.color)) data.color = body.color || null;
  if (enviado(body.departamento)) data.departamento = body.departamento || null;
  if (enviado(body.tipoDocumento)) data.tipoDocumento = body.tipoDocumento || null;
  if (enviado(body.valorPatente)) data.valorPatente = body.valorPatente ? parseFloat(body.valorPatente) : null;
  if (enviado(body.escribana)) data.escribana = body.escribana || null;

  return data;
};

module.exports = { armarDatosAuto };
