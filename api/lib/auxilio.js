// Servicio de auxilio (camion): trabajos de seguros y de uso particular, valores de cada planilla
// y usuarios de los choferes. Todo vive bajo /api/auxilio y es independiente del resto de la app.
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body: validarCampo, validationResult } = require('express-validator');
const {
  MESES_ACTIVOS, CATEGORIAS_GASTO, mesActual, primerMesActivo, inicioActivo, estaArchivado, nombreVisible, resumirPeriodo,
  resumirPendientes, detectarRevision, totalDeTrabajo
} = require('./auxilioPeriodos');
const { crearPush } = require('./push');

const TIPOS = ['seguro', 'particular'];
const MAX_TRABAJOS = 5000;

const redondear = (valor) => Math.round(valor * 100) / 100;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const aFecha = (texto) => {
  if (typeof texto !== 'string' || !FECHA.test(texto)) return null;
  const fecha = new Date(`${texto}T00:00:00.000Z`);
  return Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== texto ? null : fecha;
};

// Texto opcional: vacio -> null; si es demasiado largo devuelve undefined (invalido)
const aTexto = (valor, max) => {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  if (texto === '') return null;
  return texto.length > max ? undefined : texto;
};

// Monto opcional: vacio -> null; negativo o no numerico devuelve undefined (invalido)
const aMonto = (valor) => {
  if (valor === undefined || valor === null || String(valor).trim() === '') return null;
  const numero = Number(String(valor).replace(',', '.'));
  return Number.isFinite(numero) && numero >= 0 && numero < 100000000 ? redondear(numero) : undefined;
};

const aBooleano = (valor) => valor === true || valor === 'true' || valor === 'si' || valor === 'sí' || valor === 1;

// Valida y normaliza los datos de un trabajo. Devuelve { error } o { datos }.
const prepararTrabajo = (body, { exigirTipo }) => {
  const datos = {};

  if (exigirTipo || body.tipo !== undefined) {
    if (!TIPOS.includes(body.tipo)) return { error: 'El tipo de trabajo debe ser "seguro" o "particular"' };
    datos.tipo = body.tipo;
  }

  const fecha = aFecha(body.fecha);
  if (!fecha) return { error: 'La fecha no es válida' };
  datos.fecha = fecha;

  const matricula = aTexto(body.matricula, 12);
  if (!matricula) return { error: 'La matrícula es obligatoria (hasta 12 caracteres)' };
  datos.matricula = matricula.toUpperCase();

  const marca = aTexto(body.marca, 60);
  if (!marca) return { error: 'La marca es obligatoria (hasta 60 caracteres)' };
  datos.marca = marca;

  const origen = aTexto(body.origen, 120);
  if (!origen) return { error: 'El origen es obligatorio (hasta 120 caracteres)' };
  datos.origen = origen;

  const destino = aTexto(body.destino, 120);
  if (destino === undefined) return { error: 'El destino es demasiado largo (máximo 120 caracteres)' };
  datos.destino = destino;

  const movida = aMonto(body.movida);
  const kmExtras = aMonto(body.kmExtras);
  const otros = aMonto(body.otros);
  if (movida === undefined || kmExtras === undefined || otros === undefined) {
    return { error: 'Los importes deben ser números mayores o iguales a cero' };
  }
  datos.movida = movida;
  datos.kmExtras = kmExtras;
  datos.otros = otros;
  datos.peajes = aBooleano(body.peajes);
  if (body.cobrado !== undefined) datos.cobrado = aBooleano(body.cobrado);

  const observaciones = aTexto(body.observaciones, 500);
  if (observaciones === undefined) return { error: 'Las observaciones son demasiado largas (máximo 500 caracteres)' };
  datos.observaciones = observaciones;

  datos.total = redondear((movida || 0) + (kmExtras || 0) + (otros || 0));
  return { datos };
};

// Los choferes no cargan en meses archivados; el administrador puede corregir y borrar todo.
const MENSAJE_ARCHIVADO = 'Ese mes ya está archivado (pasaron más de 3 meses): no se puede cargar ahí';

const mostrarTrabajo = (trabajo) => {
  const fecha = trabajo.fecha.toISOString().slice(0, 10);
  const archivado = estaArchivado(fecha);
  // El chofer puede corregir o borrar sus viajes mientras el mes siga activo y el administrador no los haya revisado
  return { ...trabajo, fecha, cargadoPorNombre: nombreVisible(trabajo.cargadoPorNombre), archivado, puedeEditarChofer: !archivado && !trabajo.revisado };
};

const MENSAJE_AJENO = 'Solo podés modificar los viajes que cargaste vos';
const MENSAJE_REVISADO = 'El administrador ya revisó este viaje. Si hay algo para corregir, avisale';

// Valida y normaliza los datos de un gasto. Devuelve { error } o { datos }.
const prepararGasto = (body) => {
  const datos = {};
  const fecha = aFecha(body.fecha);
  if (!fecha) return { error: 'La fecha no es válida' };
  datos.fecha = fecha;

  if (!CATEGORIAS_GASTO.includes(body.categoria)) return { error: 'La categoría del gasto no es válida' };
  datos.categoria = body.categoria;

  const monto = aMonto(body.monto);
  if (monto === undefined || monto === null || monto <= 0) return { error: 'El monto debe ser un número mayor a cero' };
  datos.monto = monto;

  const litros = aMonto(body.litros);
  if (litros === undefined) return { error: 'Los litros deben ser un número mayor o igual a cero' };
  datos.litros = datos.categoria === 'gasoil' ? litros : null;

  const descripcion = aTexto(body.descripcion, 200);
  if (descripcion === undefined) return { error: 'La descripción es demasiado larga (máximo 200 caracteres)' };
  datos.descripcion = descripcion;
  return { datos };
};

const mostrarGasto = (gasto) => {
  const fecha = gasto.fecha.toISOString().slice(0, 10);
  return { ...gasto, fecha, cargadoPorNombre: nombreVisible(gasto.cargadoPorNombre), archivado: estaArchivado(fecha) };
};

// opciones.push permite probar el envio de avisos sin mandar notificaciones de verdad
const crearRouterAuxilio = (prisma, opciones = {}) => {
  const router = express.Router();
  const push = opciones.push || crearPush(prisma);
  const dinero = (v) => `$ ${new Intl.NumberFormat('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(v) || 0)}`;
  // Avisa al administrador sin hacer esperar de mas a quien cargo
  const avisar = (aviso) => Promise.race([push.avisarAdmins(aviso), new Promise((r) => setTimeout(r, 2500))]);
  // Modo prueba (Shift+P): vale para el administrador y para los choferes, y solo si la pantalla lo pide (cabecera X-Modo-Prueba).
  // Lo de prueba se guarda aparte, nunca se mezcla con lo real (reportes, Excel, pendientes) y nunca manda avisos a nadie.
  // Cada chofer ve solo su propia prueba; el administrador ve toda la prueba.
  // Clave de la carga hecha desde el celular (sin señal): si el envio se repite, se devuelve lo ya guardado y no se carga dos veces.
  const claveDe = (req) => {
    const c = req.body && typeof req.body.claveLocal === 'string' ? req.body.claveLocal.trim() : '';
    return /^[A-Za-z0-9_-]{8,64}$/.test(c) ? c : null;
  };
  const enPrueba = (req) => !!req.user && req.headers['x-modo-prueba'] === '1';

  // Solo el administrador y los choferes entran a esta parte
  const autenticar = (req, res, next) => {
    const cabecera = req.headers.authorization;
    const token = cabecera && cabecera.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Token no proporcionado' });
    jwt.verify(token, process.env.JWT_SECRET, (err, usuario) => {
      if (err) return res.status(403).json({ error: 'Token inválido o expirado' });
      if (usuario.rol !== 'admin' && usuario.rol !== 'chofer') {
        return res.status(403).json({ error: 'Acceso denegado' });
      }
      req.user = usuario;
      if (usuario.rol !== 'chofer') return next();
      // Un chofer dado de baja pierde el acceso enseguida, aunque su sesión no haya vencido
      prisma.usuario
        .findUnique({ where: { id: usuario.id }, select: { id: true } })
        .then((existe) => (existe ? next() : res.status(401).json({ error: 'Usuario dado de baja' })))
        .catch((error) => fallo(res, error, 'Error al verificar el usuario'));
    });
  };

  const soloAdmin = (req, res, next) =>
    req.user.rol === 'admin' ? next() : res.status(403).json({ error: 'Solo el administrador puede hacer esto' });

  // Si la tabla todavia no existe en la base, se avisa claro en vez de un error generico
  const fallo = (res, error, mensaje) => {
    if (error && (error.code === 'P2021' || error.code === 'P2022')) {
      return res.status(503).json({ error: 'La sección de auxilio todavía no está habilitada en la base de datos' });
    }
    console.error(mensaje, error && error.message);
    return res.status(500).json({ error: mensaje });
  };

  const nombreDe = async (usuario) => {
    if (usuario.rol === 'chofer') {
      const chofer = await prisma.choferAuxilio.findUnique({ where: { usuarioId: usuario.id } });
      if (chofer) return chofer.nombre;
    }
    return nombreVisible(usuario.email);
  };

  router.use(autenticar);

  // Quien esta conectado (para mostrar su nombre)
  router.get('/yo', async (req, res) => {
    try {
      res.json({
        rol: req.user.rol,
        nombre: await nombreDe(req.user),
        mesActual: mesActual(),
        primerMesActivo: primerMesActivo(),
        mesesActivos: MESES_ACTIVOS
      });
    } catch (error) {
      fallo(res, error, 'Error al obtener el usuario');
    }
  });

  // ---------- Sugerencias para cargar mas rapido ----------
  // Vehiculos y lugares de los ultimos viajes (el chofer solo ve los suyos; el administrador, todos)
  router.get('/sugerencias', async (req, res) => {
    try {
      const where = { prueba: enPrueba(req), ...(req.user.rol === 'chofer' ? { cargadoPorId: req.user.id } : {}) };
      const recientes = await prisma.trabajoAuxilio.findMany({
        where,
        orderBy: { id: 'desc' },
        take: 400,
        select: { matricula: true, marca: true, origen: true, destino: true }
      });
      const vehiculos = new Map();
      const lugares = new Map();
      const marcas = new Map();
      recientes.forEach((t) => {
        if (!vehiculos.has(t.matricula)) vehiculos.set(t.matricula, t.marca); // el primero es el mas reciente
        marcas.set(t.marca, (marcas.get(t.marca) || 0) + 1);
        [t.origen, t.destino].filter(Boolean).forEach((l) => lugares.set(l, (lugares.get(l) || 0) + 1));
      });
      const masUsados = (mapa, limite) => [...mapa.entries()].sort((a, b) => b[1] - a[1]).slice(0, limite).map(([nombre]) => nombre);
      res.json({
        vehiculos: [...vehiculos.entries()].slice(0, 150).map(([matricula, marca]) => ({ matricula, marca })),
        marcas: masUsados(marcas, 60),
        lugares: masUsados(lugares, 60)
      });
    } catch (error) {
      fallo(res, error, 'Error al obtener las sugerencias');
    }
  });

  // ---------- Trabajos ----------
  router.get('/trabajos', async (req, res) => {
    try {
      const { tipo, desde, hasta, choferId, cobrado } = req.query;
      const where = { prueba: enPrueba(req) };
      if (cobrado !== undefined) {
        if (cobrado !== 'true' && cobrado !== 'false') return res.status(400).json({ error: 'Filtro de cobro inválido' });
        where.cobrado = cobrado === 'true';
      }
      if (tipo !== undefined) {
        if (!TIPOS.includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
        where.tipo = tipo;
      }
      if (desde !== undefined || hasta !== undefined) {
        where.fecha = {};
        if (desde !== undefined) {
          const fecha = aFecha(desde);
          if (!fecha) return res.status(400).json({ error: 'Fecha "desde" inválida' });
          where.fecha.gte = fecha;
        }
        if (hasta !== undefined) {
          const fecha = aFecha(hasta);
          if (!fecha) return res.status(400).json({ error: 'Fecha "hasta" inválida' });
          where.fecha.lte = fecha;
        }
      }
      if (req.user.rol === 'chofer') {
        where.cargadoPorId = req.user.id;
        where.fecha = { ...(where.fecha || {}) };
        const inicio = aFecha(inicioActivo());
        if (!where.fecha.gte || where.fecha.gte < inicio) where.fecha.gte = inicio;
      } else if (choferId !== undefined) {
        const id = parseInt(choferId, 10);
        if (!Number.isInteger(id)) return res.status(400).json({ error: 'Chofer inválido' });
        where.cargadoPorId = id;
      }

      const trabajos = await prisma.trabajoAuxilio.findMany({
        where,
        orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
        take: MAX_TRABAJOS
      });
      res.json(trabajos.map(mostrarTrabajo));
    } catch (error) {
      fallo(res, error, 'Error al obtener los trabajos');
    }
  });

  router.post('/trabajos', async (req, res) => {
    try {
      const { error, datos } = prepararTrabajo(req.body || {}, { exigirTipo: true });
      if (error) return res.status(400).json({ error });
      if (req.user.rol === 'chofer' && estaArchivado(datos.fecha.toISOString())) return res.status(400).json({ error: MENSAJE_ARCHIVADO });
      if (req.user.rol === 'chofer' && datos.total <= 0) {
        return res.status(400).json({ error: 'Ingresá cuánto cobraste (movida, km extras u otros)' });
      }
      // Los particulares se cobran en el momento; los de seguro quedan pendientes hasta que el administrador los marque.
      // Un chofer no decide el estado de cobro.
      if (req.user.rol === 'chofer' || datos.cobrado === undefined) datos.cobrado = datos.tipo === 'particular';
      const nombre = await nombreDe(req.user);
      const clave = claveDe(req);
      if (clave) {
        const previo = await prisma.trabajoAuxilio.findUnique({ where: { claveLocal: clave } });
        if (previo) {
          if (previo.cargadoPorId !== req.user.id) return res.status(409).json({ error: 'Clave repetida' });
          return res.status(200).json(mostrarTrabajo(previo)); // ya estaba guardado: no se vuelve a cargar ni a avisar
        }
      }
      let trabajo;
      try {
        trabajo = await prisma.trabajoAuxilio.create({
          data: { ...datos, fechaCobro: datos.cobrado ? new Date() : null, cargadoPorId: req.user.id, cargadoPorNombre: nombre, prueba: enPrueba(req), claveLocal: clave }
        });
      } catch (errorCrear) {
        // Dos envios casi a la vez con la misma clave: gana el primero y el segundo recibe lo ya guardado
        if (clave && errorCrear && errorCrear.code === 'P2002') {
          const previo = await prisma.trabajoAuxilio.findUnique({ where: { claveLocal: clave } });
          if (previo && previo.cargadoPorId === req.user.id) return res.status(200).json(mostrarTrabajo(previo));
        }
        throw errorCrear;
      }
      if (req.user.rol === 'chofer' && !enPrueba(req)) {
        await avisar({ titulo: `Nuevo viaje de ${nombre}`, cuerpo: `${trabajo.matricula} - ${dinero(totalDeTrabajo(trabajo))}` });
      }
      res.status(201).json(mostrarTrabajo(trabajo));
    } catch (error) {
      fallo(res, error, 'Error al guardar el trabajo');
    }
  });

  // Marca varios viajes como cobrados (o pendientes) de una vez
  router.put('/trabajos/cobro', soloAdmin, async (req, res) => {
    try {
      const { ids, cobrado } = req.body || {};
      if (!Array.isArray(ids) || ids.length === 0 || ids.length > 1000 || !ids.every((n) => Number.isInteger(n))) {
        return res.status(400).json({ error: 'Elegí los viajes que querés marcar' });
      }
      if (typeof cobrado !== 'boolean') return res.status(400).json({ error: 'Indicá si están cobrados o pendientes' });
      const resultado = await prisma.trabajoAuxilio.updateMany({
        where: { id: { in: ids }, prueba: enPrueba(req) },
        data: { cobrado, fechaCobro: cobrado ? new Date() : null }
      });
      res.json({ actualizados: resultado.count });
    } catch (error) {
      fallo(res, error, 'Error al actualizar el cobro');
    }
  });

  router.put('/trabajos/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const actual = await prisma.trabajoAuxilio.findUnique({ where: { id } });
      if (!actual || actual.prueba !== enPrueba(req)) return res.status(404).json({ error: 'Trabajo no encontrado' });
      const esChofer = req.user.rol === 'chofer';
      if (esChofer) {
        if (actual.cargadoPorId !== req.user.id) return res.status(403).json({ error: MENSAJE_AJENO });
        if (estaArchivado(actual.fecha.toISOString())) return res.status(409).json({ error: MENSAJE_ARCHIVADO });
        if (actual.revisado) return res.status(409).json({ error: MENSAJE_REVISADO });
      }
      const { error, datos } = prepararTrabajo(req.body || {}, { exigirTipo: false });
      if (error) return res.status(400).json({ error });
      if (esChofer) {
        // El chofer corrige los datos del viaje, pero no su tipo ni su estado de cobro
        delete datos.tipo;
        delete datos.cobrado;
        if (estaArchivado(datos.fecha.toISOString())) return res.status(400).json({ error: MENSAJE_ARCHIVADO });
        if (datos.total <= 0) return res.status(400).json({ error: 'Ingresá cuánto cobraste (movida, km extras u otros)' });
      } else if (datos.cobrado !== undefined) {
        // Si el administrador lo edita, se actualiza la fecha de cobro si cambió el estado
        datos.fechaCobro = datos.cobrado ? (actual.cobrado && actual.fechaCobro ? actual.fechaCobro : new Date()) : null;
      }
      // Si lo edita el administrador, ya lo miró
      const trabajo = await prisma.trabajoAuxilio.update({ where: { id }, data: esChofer ? datos : { ...datos, revisado: true } });
      if (esChofer && !enPrueba(req)) {
        await avisar({ titulo: `${await nombreDe(req.user)} modificó un viaje`, cuerpo: `${trabajo.matricula} - ${dinero(totalDeTrabajo(trabajo))}` });
      }
      res.json(mostrarTrabajo(trabajo));
    } catch (error) {
      fallo(res, error, 'Error al actualizar el trabajo');
    }
  });

  router.delete('/trabajos/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const actual = await prisma.trabajoAuxilio.findUnique({ where: { id } });
      if (!actual || actual.prueba !== enPrueba(req)) return res.status(404).json({ error: 'Trabajo no encontrado' });
      const esChofer = req.user.rol === 'chofer';
      if (esChofer) {
        if (actual.cargadoPorId !== req.user.id) return res.status(403).json({ error: MENSAJE_AJENO });
        if (estaArchivado(actual.fecha.toISOString())) return res.status(409).json({ error: MENSAJE_ARCHIVADO });
        if (actual.revisado) return res.status(409).json({ error: MENSAJE_REVISADO });
      }
      await prisma.trabajoAuxilio.deleteMany({ where: { id } });
      if (esChofer && !enPrueba(req)) {
        await avisar({ titulo: `${await nombreDe(req.user)} eliminó un viaje`, cuerpo: `${actual.matricula} - ${dinero(totalDeTrabajo(actual))}` });
      }
      res.json({ mensaje: 'Trabajo eliminado' });
    } catch (error) {
      fallo(res, error, 'Error al eliminar el trabajo');
    }
  });

  // ---------- Gastos (gasoil, mantenimiento, etc.) ----------
  router.get('/gastos', async (req, res) => {
    try {
      const { categoria, desde, hasta } = req.query;
      const where = { prueba: enPrueba(req) };
      if (categoria !== undefined) {
        if (!CATEGORIAS_GASTO.includes(categoria)) return res.status(400).json({ error: 'Categoría inválida' });
        where.categoria = categoria;
      }
      where.fecha = {};
      if (desde !== undefined) {
        const fecha = aFecha(desde);
        if (!fecha) return res.status(400).json({ error: 'Fecha "desde" inválida' });
        where.fecha.gte = fecha;
      }
      if (hasta !== undefined) {
        const fecha = aFecha(hasta);
        if (!fecha) return res.status(400).json({ error: 'Fecha "hasta" inválida' });
        where.fecha.lte = fecha;
      }
      if (req.user.rol === 'chofer') {
        where.cargadoPorId = req.user.id;
        const inicio = aFecha(inicioActivo());
        if (!where.fecha.gte || where.fecha.gte < inicio) where.fecha.gte = inicio;
      }
      const gastos = await prisma.gastoAuxilio.findMany({
        where,
        orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
        take: MAX_TRABAJOS
      });
      res.json(gastos.map(mostrarGasto));
    } catch (error) {
      fallo(res, error, 'Error al obtener los gastos');
    }
  });

  router.post('/gastos', async (req, res) => {
    try {
      const { error, datos } = prepararGasto(req.body || {});
      if (error) return res.status(400).json({ error });
      if (req.user.rol === 'chofer' && estaArchivado(datos.fecha.toISOString())) return res.status(400).json({ error: MENSAJE_ARCHIVADO });
      const nombre = await nombreDe(req.user);
      const clave = claveDe(req);
      if (clave) {
        const previo = await prisma.gastoAuxilio.findUnique({ where: { claveLocal: clave } });
        if (previo) {
          if (previo.cargadoPorId !== req.user.id) return res.status(409).json({ error: 'Clave repetida' });
          return res.status(200).json(mostrarGasto(previo));
        }
      }
      let gasto;
      try {
        gasto = await prisma.gastoAuxilio.create({
          data: { ...datos, cargadoPorId: req.user.id, cargadoPorNombre: nombre, prueba: enPrueba(req), claveLocal: clave }
        });
      } catch (errorCrear) {
        if (clave && errorCrear && errorCrear.code === 'P2002') {
          const previo = await prisma.gastoAuxilio.findUnique({ where: { claveLocal: clave } });
          if (previo && previo.cargadoPorId === req.user.id) return res.status(200).json(mostrarGasto(previo));
        }
        throw errorCrear;
      }
      if (req.user.rol === 'chofer' && !enPrueba(req)) {
        const categoria = { gasoil: 'Gasoil', mantenimiento: 'Mantenimiento', neumaticos: 'Neumáticos', peajes: 'Peajes', otros: 'Otros' }[gasto.categoria] || gasto.categoria;
        await avisar({ titulo: `Nuevo gasto de ${nombre}`, cuerpo: `${categoria} - ${dinero(gasto.monto)}` });
      }
      res.status(201).json(mostrarGasto(gasto));
    } catch (error) {
      fallo(res, error, 'Error al guardar el gasto');
    }
  });

  router.put('/gastos/:id', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const actual = await prisma.gastoAuxilio.findUnique({ where: { id } });
      if (!actual || actual.prueba !== enPrueba(req)) return res.status(404).json({ error: 'Gasto no encontrado' });
      const { error, datos } = prepararGasto(req.body || {});
      if (error) return res.status(400).json({ error });
      res.json(mostrarGasto(await prisma.gastoAuxilio.update({ where: { id }, data: { ...datos, revisado: true } })));
    } catch (error) {
      fallo(res, error, 'Error al actualizar el gasto');
    }
  });

  router.delete('/gastos/:id', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const actual = await prisma.gastoAuxilio.findUnique({ where: { id } });
      if (!actual || actual.prueba !== enPrueba(req)) return res.status(404).json({ error: 'Gasto no encontrado' });
      await prisma.gastoAuxilio.deleteMany({ where: { id } });
      res.json({ mensaje: 'Gasto eliminado' });
    } catch (error) {
      fallo(res, error, 'Error al eliminar el gasto');
    }
  });

  // ---------- Reportes (solo administrador) ----------
  router.get('/reportes', soloAdmin, async (req, res) => {
    try {
      const desde = aFecha(req.query.desde);
      const hasta = aFecha(req.query.hasta);
      if (!desde || !hasta) return res.status(400).json({ error: 'Indicá las fechas "desde" y "hasta"' });
      if (hasta < desde) return res.status(400).json({ error: 'La fecha "hasta" no puede ser anterior a "desde"' });
      if ((hasta - desde) / 86400000 > 400) return res.status(400).json({ error: 'El período no puede superar 13 meses' });
      const rango = { gte: desde, lte: hasta };
      const [trabajos, gastos] = await Promise.all([
        prisma.trabajoAuxilio.findMany({
          where: { fecha: rango, prueba: enPrueba(req) },
          select: { fecha: true, tipo: true, movida: true, kmExtras: true, otros: true, peajes: true, cobrado: true, cargadoPorNombre: true }
        }),
        prisma.gastoAuxilio.findMany({ where: { fecha: rango, prueba: enPrueba(req) }, select: { fecha: true, categoria: true, monto: true, litros: true } })
      ]);
      res.json(resumirPeriodo({ trabajos, gastos, desde: req.query.desde, hasta: req.query.hasta }));
    } catch (error) {
      fallo(res, error, 'Error al armar el reporte');
    }
  });

  // ---------- Control para el administrador ----------
  // Lo que falta cobrar, de todos los meses
  router.get('/pendientes', soloAdmin, async (req, res) => {
    try {
      const trabajos = await prisma.trabajoAuxilio.findMany({
        where: { cobrado: false, prueba: enPrueba(req) },
        select: { fecha: true, tipo: true, movida: true, kmExtras: true, otros: true, cobrado: true }
      });
      res.json(resumirPendientes(trabajos));
    } catch (error) {
      fallo(res, error, 'Error al obtener lo pendiente de cobro');
    }
  });

  // Cosas que probablemente tienen un error o merecen una mirada
  router.get('/revisar', soloAdmin, async (req, res) => {
    try {
      const hoy = new Date();
      const desde = new Date(hoy.getTime() - 120 * 86400000);
      const [trabajos, gastos] = await Promise.all([
        prisma.trabajoAuxilio.findMany({
          where: { prueba: enPrueba(req), OR: [{ fecha: { gte: desde } }, { cobrado: false, tipo: 'seguro' }] },
          select: { id: true, fecha: true, tipo: true, matricula: true, movida: true, kmExtras: true, otros: true, cobrado: true, revisado: true }
        }),
        prisma.gastoAuxilio.findMany({
          where: { fecha: { gte: desde }, prueba: enPrueba(req) },
          select: { id: true, fecha: true, categoria: true, monto: true, descripcion: true, revisado: true }
        })
      ]);
      const items = detectarRevision({ trabajos, gastos, hoy });
      res.json({ total: items.length, items: items.slice(0, 100) });
    } catch (error) {
      fallo(res, error, 'Error al armar la lista para revisar');
    }
  });

  // El administrador mira un viaje o gasto y dice "esta bien": no vuelve a aparecer en la lista
  router.put('/revisar/:item/:id/ok', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const modelo = req.params.item === 'viaje' ? prisma.trabajoAuxilio : req.params.item === 'gasto' ? prisma.gastoAuxilio : null;
      if (!modelo) return res.status(400).json({ error: 'Tipo inválido' });
      const resultado = await modelo.updateMany({ where: { id, prueba: enPrueba(req) }, data: { revisado: true } });
      if (resultado.count === 0) return res.status(404).json({ error: 'No encontrado' });
      res.json({ mensaje: 'Listo' });
    } catch (error) {
      fallo(res, error, 'Error al marcar como revisado');
    }
  });

  // Borra lo cargado en modo prueba (el administrador, toda la prueba; un chofer, solo la suya).
  // Solo funciona estando en modo prueba y nunca toca lo real.
  router.delete('/prueba', async (req, res) => {
    try {
      if (!enPrueba(req)) return res.status(400).json({ error: 'Solo se puede borrar lo de prueba estando en modo prueba' });
      const donde = req.user.rol === 'chofer' ? { prueba: true, cargadoPorId: req.user.id } : { prueba: true };
      const [viajes, gastos] = await Promise.all([
        prisma.trabajoAuxilio.deleteMany({ where: donde }),
        prisma.gastoAuxilio.deleteMany({ where: donde })
      ]);
      res.json({ viajes: viajes.count, gastos: gastos.count });
    } catch (error) {
      fallo(res, error, 'Error al borrar lo de prueba');
    }
  });

  // Huella liviana de viajes y gastos: cambia cuando alguien carga, corrige o borra algo.
  // Las pantallas la consultan cada pocos segundos y recargan las listas solo si cambio (casi en tiempo real).
  router.get('/cambios', async (req, res) => {
    try {
      const donde = { prueba: enPrueba(req) };
      const [viajes, gastos] = await Promise.all([
        prisma.trabajoAuxilio.aggregate({ where: donde, _count: { _all: true }, _max: { updatedAt: true } }),
        prisma.gastoAuxilio.aggregate({ where: donde, _count: { _all: true }, _max: { updatedAt: true } })
      ]);
      const parte = (x) => `${x._count._all}:${x._max.updatedAt ? new Date(x._max.updatedAt).getTime() : 0}`;
      res.set('Cache-Control', 'no-store');
      res.json({ firma: `${parte(viajes)}|${parte(gastos)}` });
    } catch (error) {
      console.error('Error al consultar cambios de auxilio:', error);
      res.status(500).json({ error: 'No se pudieron consultar los cambios' });
    }
  });

  // Lo que cargaron los choferes desde la ultima vez que el administrador miro
  router.get('/novedades', soloAdmin, async (req, res) => {
    try {
      const ahora = new Date();
      const desde = req.query.desde ? new Date(req.query.desde) : new Date(ahora.getTime() - 86400000);
      if (Number.isNaN(desde.getTime())) return res.status(400).json({ error: 'Fecha inválida' });
      const where = { createdAt: { gt: desde }, cargadoPorId: { not: null, notIn: [req.user.id] }, prueba: enPrueba(req) };
      const [viajes, gastos] = await Promise.all([
        prisma.trabajoAuxilio.findMany({ where, select: { cargadoPorNombre: true } }),
        prisma.gastoAuxilio.findMany({ where, select: { cargadoPorNombre: true } })
      ]);
      const personas = new Map();
      const sumar = (nombre, campo) => {
        const clave = nombreVisible(nombre);
        const p = personas.get(clave) || { nombre: clave, viajes: 0, gastos: 0 };
        p[campo] += 1;
        personas.set(clave, p);
      };
      viajes.forEach((v) => sumar(v.cargadoPorNombre, 'viajes'));
      gastos.forEach((g) => sumar(g.cargadoPorNombre, 'gastos'));
      res.json({ viajes: viajes.length, gastos: gastos.length, personas: [...personas.values()], desde: desde.toISOString(), ahora: ahora.toISOString() });
    } catch (error) {
      fallo(res, error, 'Error al obtener las novedades');
    }
  });

  // ---------- Avisos al celular ----------
  router.get('/push/clave', soloAdmin, (req, res) => {
    res.json({ disponible: push.disponible, clave: push.clavePublica });
  });

  router.post('/push/suscribir', soloAdmin, async (req, res) => {
    try {
      if (!push.disponible) return res.status(503).json({ error: 'Los avisos todavía no están configurados en el servidor' });
      await push.suscribir(req.user.id, req.body || {});
      res.status(201).json({ mensaje: 'Avisos activados' });
    } catch (error) {
      if (error && error.message === 'Suscripción inválida') return res.status(400).json({ error: error.message });
      fallo(res, error, 'Error al activar los avisos');
    }
  });

  router.post('/push/desuscribir', soloAdmin, async (req, res) => {
    try {
      const endpoint = (req.body || {}).endpoint;
      if (typeof endpoint !== 'string') return res.status(400).json({ error: 'Falta el celular' });
      await push.desuscribir(req.user.id, endpoint);
      res.json({ mensaje: 'Avisos desactivados' });
    } catch (error) {
      fallo(res, error, 'Error al desactivar los avisos');
    }
  });

  // ---------- Datos del encabezado de cada planilla ----------
  router.get('/config', async (req, res) => {
    try {
      const guardadas = await prisma.auxilioConfig.findMany();
      const config = {};
      TIPOS.forEach((tipo) => {
        config[tipo] =
          guardadas.find((c) => c.tipo === tipo) || { tipo, nombre: null, localidad: null, valorMovida: null, valorKmExtra: null };
      });
      res.json(config);
    } catch (error) {
      fallo(res, error, 'Error al obtener los datos de la planilla');
    }
  });

  router.put('/config/:tipo', soloAdmin, async (req, res) => {
    try {
      const { tipo } = req.params;
      if (!TIPOS.includes(tipo)) return res.status(400).json({ error: 'Tipo inválido' });
      const body = req.body || {};
      const nombre = aTexto(body.nombre, 80);
      const localidad = aTexto(body.localidad, 80);
      const valorMovida = aMonto(body.valorMovida);
      const valorKmExtra = aMonto(body.valorKmExtra);
      if (nombre === undefined || localidad === undefined) {
        return res.status(400).json({ error: 'El nombre y la localidad admiten hasta 80 caracteres' });
      }
      if (valorMovida === undefined || valorKmExtra === undefined) {
        return res.status(400).json({ error: 'Los valores deben ser números mayores o iguales a cero' });
      }
      const datos = { nombre, localidad, valorMovida, valorKmExtra };
      const config = await prisma.auxilioConfig.upsert({
        where: { tipo },
        create: { tipo, ...datos },
        update: datos
      });
      res.json(config);
    } catch (error) {
      fallo(res, error, 'Error al guardar los datos de la planilla');
    }
  });

  // ---------- Choferes (usuarios del camion) ----------
  router.get('/choferes', soloAdmin, async (req, res) => {
    try {
      const [choferes, usuarios] = await Promise.all([
        prisma.choferAuxilio.findMany({ orderBy: { nombre: 'asc' } }),
        prisma.usuario.findMany({ where: { rol: 'chofer' }, select: { id: true, email: true } })
      ]);
      const porId = new Map(usuarios.map((u) => [u.id, u]));
      res.json(
        choferes
          .filter((c) => porId.has(c.usuarioId))
          .map((c) => ({ usuarioId: c.usuarioId, nombre: c.nombre, email: porId.get(c.usuarioId).email }))
      );
    } catch (error) {
      fallo(res, error, 'Error al obtener los choferes');
    }
  });

  router.post('/choferes', soloAdmin, async (req, res) => {
    let usuario = null;
    try {
      const body = req.body || {};
      const nombre = aTexto(body.nombre, 80);
      if (!nombre || nombre.length < 2) return res.status(400).json({ error: 'El nombre es obligatorio (2 a 80 caracteres)' });
      // Se guarda normalizado igual que al iniciar sesión, para que ambos coincidan
      await validarCampo('email').isEmail().normalizeEmail().run(req);
      if (!validationResult(req).isEmpty()) return res.status(400).json({ error: 'El correo no es válido' });
      const email = req.body.email;
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 8 || password.length > 72) {
        return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 72 caracteres' });
      }
      if (await prisma.usuario.findFirst({ where: { email } })) {
        return res.status(400).json({ error: 'Ya existe un usuario con ese correo' });
      }

      usuario = await prisma.usuario.create({
        data: { email, password: await bcrypt.hash(password, 10), rol: 'chofer' }
      });
      await prisma.choferAuxilio.create({ data: { usuarioId: usuario.id, nombre } });
      res.status(201).json({ usuarioId: usuario.id, nombre, email });
    } catch (error) {
      if (usuario) await prisma.usuario.deleteMany({ where: { id: usuario.id } }).catch(() => {});
      fallo(res, error, 'Error al crear el chofer');
    }
  });

  router.put('/choferes/:usuarioId/password', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.usuarioId, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const password = typeof (req.body || {}).password === 'string' ? req.body.password : '';
      if (password.length < 8 || password.length > 72) {
        return res.status(400).json({ error: 'La contraseña debe tener entre 8 y 72 caracteres' });
      }
      const resultado = await prisma.usuario.updateMany({
        where: { id, rol: 'chofer' },
        data: { password: await bcrypt.hash(password, 10) }
      });
      if (resultado.count === 0) return res.status(404).json({ error: 'Chofer no encontrado' });
      res.json({ mensaje: 'Contraseña actualizada' });
    } catch (error) {
      fallo(res, error, 'Error al cambiar la contraseña');
    }
  });

  router.delete('/choferes/:usuarioId', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.usuarioId, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const resultado = await prisma.usuario.deleteMany({ where: { id, rol: 'chofer' } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Chofer no encontrado' });
      await prisma.choferAuxilio.deleteMany({ where: { usuarioId: id } });
      // Con ?conDatos=true se borra también todo lo que cargó (viajes y gastos); si no, se conserva
      if (req.query.conDatos === 'true') {
        const [viajes, gastos] = await Promise.all([
          prisma.trabajoAuxilio.deleteMany({ where: { cargadoPorId: id } }),
          prisma.gastoAuxilio.deleteMany({ where: { cargadoPorId: id } })
        ]);
        return res.json({ mensaje: 'Chofer eliminado junto con todo lo que cargó', viajes: viajes.count, gastos: gastos.count });
      }
      res.json({ mensaje: 'Chofer eliminado. Sus trabajos cargados se conservan.' });
    } catch (error) {
      fallo(res, error, 'Error al eliminar el chofer');
    }
  });

  return router;
};

module.exports = { crearRouterAuxilio, prepararTrabajo };
