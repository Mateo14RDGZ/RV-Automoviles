// Servicio de auxilio (camion): trabajos de seguros y de uso particular, valores de cada planilla
// y usuarios de los choferes. Todo vive bajo /api/auxilio y es independiente del resto de la app.
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body: validarCampo, validationResult } = require('express-validator');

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

  const observaciones = aTexto(body.observaciones, 500);
  if (observaciones === undefined) return { error: 'Las observaciones son demasiado largas (máximo 500 caracteres)' };
  datos.observaciones = observaciones;

  datos.total = redondear((movida || 0) + (kmExtras || 0) + (otros || 0));
  return { datos };
};

const mostrarTrabajo = (trabajo) => ({ ...trabajo, fecha: trabajo.fecha.toISOString().slice(0, 10) });

const crearRouterAuxilio = (prisma) => {
  const router = express.Router();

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
    return usuario.email || 'Administrador';
  };

  router.use(autenticar);

  // Quien esta conectado (para mostrar su nombre)
  router.get('/yo', async (req, res) => {
    try {
      res.json({ rol: req.user.rol, nombre: await nombreDe(req.user) });
    } catch (error) {
      fallo(res, error, 'Error al obtener el usuario');
    }
  });

  // ---------- Trabajos ----------
  router.get('/trabajos', async (req, res) => {
    try {
      const { tipo, desde, hasta, choferId } = req.query;
      const where = {};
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
      const trabajo = await prisma.trabajoAuxilio.create({
        data: { ...datos, cargadoPorId: req.user.id, cargadoPorNombre: await nombreDe(req.user) }
      });
      res.status(201).json(mostrarTrabajo(trabajo));
    } catch (error) {
      fallo(res, error, 'Error al guardar el trabajo');
    }
  });

  router.put('/trabajos/:id', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const actual = await prisma.trabajoAuxilio.findUnique({ where: { id } });
      if (!actual) return res.status(404).json({ error: 'Trabajo no encontrado' });
      const { error, datos } = prepararTrabajo(req.body || {}, { exigirTipo: false });
      if (error) return res.status(400).json({ error });
      const trabajo = await prisma.trabajoAuxilio.update({ where: { id }, data: datos });
      res.json(mostrarTrabajo(trabajo));
    } catch (error) {
      fallo(res, error, 'Error al actualizar el trabajo');
    }
  });

  router.delete('/trabajos/:id', soloAdmin, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Identificador inválido' });
      const resultado = await prisma.trabajoAuxilio.deleteMany({ where: { id } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Trabajo no encontrado' });
      res.json({ mensaje: 'Trabajo eliminado' });
    } catch (error) {
      fallo(res, error, 'Error al eliminar el trabajo');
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
      res.json({ mensaje: 'Chofer eliminado. Sus trabajos cargados se conservan.' });
    } catch (error) {
      fallo(res, error, 'Error al eliminar el chofer');
    }
  });

  return router;
};

module.exports = { crearRouterAuxilio, prepararTrabajo };
