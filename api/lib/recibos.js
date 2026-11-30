// Recibos de pago: se guardan los datos de cada cuota paga tal como estaban al pagar, y con ellos
// el sitio arma el PDF. Los recibos de un vehículo se borran cuando termina su plan de cuotas.
const DIA_MS = 86400000;

const numero = (valor) => (valor === null || valor === undefined ? 0 : parseFloat(valor) || 0);
const redondear = (valor) => Math.round(valor * 100) / 100;
const iso = (fecha) => (fecha ? new Date(fecha).toISOString() : null);

// Días que se conservan los recibos después de terminar el plan (RECIBOS_DIAS_RETENCION; 0 = borrar enseguida).
const diasRetencion = () => {
  const dias = parseInt(process.env.RECIBOS_DIAS_RETENCION, 10);
  return Number.isFinite(dias) && dias >= 0 ? dias : 7;
};

const montoAbonado = (pago) =>
  pago.montoPagado !== null && pago.montoPagado !== undefined ? numero(pago.montoPagado) : numero(pago.monto);

// Arma los datos del recibo de una cuota a partir de lo que hay en el sistema en este momento.
const construirDatosRecibo = ({ pago, auto, cliente, pagosDelAuto, ahora = new Date() }) => {
  const ordenados = [...pagosDelAuto].sort((a, b) => a.numeroCuota - b.numeroCuota);
  const pagadas = ordenados.filter((p) => p.estado === 'pagado');
  const pendientes = ordenados.filter((p) => p.estado !== 'pagado');

  const monto = numero(pago.monto);
  const abonado = montoAbonado(pago);
  const saldo = redondear(Math.max(0, monto - abonado));

  // Si se pagó de menos, el sistema suma la diferencia a la siguiente cuota pendiente.
  const siguiente = pendientes.find((p) => p.numeroCuota > pago.numeroCuota) || null;

  let estado = 'completo';
  if (saldo > 0) estado = 'parcial';
  else if (pendientes.length === 0) estado = 'final';

  const historial = pagadas
    .filter((p) => p.numeroCuota <= pago.numeroCuota)
    .slice(-3)
    .map((p) => ({
      numero: p.numeroCuota,
      vencimiento: iso(p.fechaVencimiento),
      fechaPago: iso(p.fechaPago || (p.id === pago.id ? ahora : null)),
      monto: redondear(montoAbonado(p)),
      estado: numero(p.monto) - montoAbonado(p) > 0.004 ? 'Parcial' : 'Pagada'
    }));

  return {
    version: 1,
    estado,
    cliente: {
      nombre: cliente.nombre || '',
      cedula: cliente.cedula || '',
      telefono: cliente.telefono || '',
      email: cliente.email || ''
    },
    vehiculo: {
      marca: auto.marca || '',
      modelo: auto.modelo || '',
      anio: auto.anio || null,
      matricula: auto.matricula || '',
      color: auto.color || ''
    },
    cuota: {
      numero: pago.numeroCuota,
      total: ordenados.length,
      monto: redondear(monto),
      abonado: redondear(abonado),
      saldo,
      vencimiento: iso(pago.fechaVencimiento),
      fechaPago: iso(pago.fechaPago || ahora)
    },
    saldoTrasladadoACuota: saldo > 0 && siguiente ? siguiente.numeroCuota : null,
    plan: {
      cuotasPagadas: pagadas.length,
      totalCuotas: ordenados.length,
      saldoRestante: redondear(pendientes.reduce((suma, p) => suma + numero(p.monto), 0)),
      proximoVencimiento: pendientes.length > 0 ? iso(pendientes[0].fechaVencimiento) : null
    },
    historial
  };
};

// Borra los recibos cuyo plazo de conservación ya pasó.
const limpiarRecibosVencidos = (prisma, ahora = new Date()) =>
  prisma.reciboPago.deleteMany({ where: { eliminarDesde: { not: null, lte: ahora } } });

// Si el plan del auto terminó (todas las cuotas pagas) marca sus recibos para borrarse pasado el plazo;
// si no terminó (por ejemplo, se devolvió una cuota) les quita la marca.
const programarRetencion = (prisma, autoId, pagosDelAuto, ahora = new Date()) => {
  const terminado = pagosDelAuto.length > 0 && pagosDelAuto.every((p) => p.estado === 'pagado');
  return prisma.reciboPago.updateMany({
    where: { autoId },
    data: { eliminarDesde: terminado ? new Date(ahora.getTime() + diasRetencion() * DIA_MS) : null }
  });
};

// Guarda (o actualiza) el recibo de una cuota paga. Devuelve null si no corresponde (cuota sin pagar
// o sin cliente).
const guardarRecibo = async (prisma, pagoId, ahora = new Date()) => {
  const pago = await prisma.pago.findUnique({
    where: { id: pagoId },
    include: { auto: { include: { cliente: true } } }
  });
  if (!pago || pago.estado !== 'pagado' || !pago.auto || !pago.auto.cliente) return null;

  const pagosDelAuto = await prisma.pago.findMany({ where: { autoId: pago.autoId }, orderBy: { numeroCuota: 'asc' } });
  const datos = construirDatosRecibo({ pago, auto: pago.auto, cliente: pago.auto.cliente, pagosDelAuto, ahora });

  await limpiarRecibosVencidos(prisma, ahora);
  const recibo = await prisma.reciboPago.upsert({
    where: { pagoId },
    create: { pagoId, autoId: pago.autoId, datos },
    update: { datos, emitidoEn: ahora }
  });
  await programarRetencion(prisma, pago.autoId, pagosDelAuto, ahora);
  return recibo;
};

// Igual que guardarRecibo para varias cuotas, pero sin romper el cobro si algo falla: el pago ya
// quedó registrado y el recibo se puede volver a generar al pedirlo.
const guardarRecibosSeguro = async (prisma, pagoIds) => {
  for (const pagoId of pagoIds) {
    try {
      await guardarRecibo(prisma, pagoId);
    } catch (error) {
      console.error(`No se pudo guardar el recibo de la cuota ${pagoId}:`, error.message);
    }
  }
};

// Al devolver una cuota (por error) se borra su recibo y el plan vuelve a estar en curso.
const olvidarReciboDeCuotaSeguro = async (prisma, pagoId, autoId) => {
  try {
    await prisma.reciboPago.deleteMany({ where: { pagoId } });
    await prisma.reciboPago.updateMany({ where: { autoId }, data: { eliminarDesde: null } });
  } catch (error) {
    console.error(`No se pudo borrar el recibo de la cuota ${pagoId}:`, error.message);
  }
};

module.exports = {
  construirDatosRecibo,
  guardarRecibo,
  guardarRecibosSeguro,
  olvidarReciboDeCuotaSeguro,
  limpiarRecibosVencidos,
  programarRetencion,
  diasRetencion
};
