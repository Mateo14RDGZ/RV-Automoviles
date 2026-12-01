const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  try {
    // Obtener token del header
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Acceso denegado. No hay token proporcionado.' });
    }

    // Verificar token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token inválido o expirado' });
  }
};

// Middleware para verificar que el usuario es administrador
const isAdmin = (req, res, next) => {
  if (req.user.rol !== 'admin') {
    return res.status(403).json({ error: 'Acceso denegado. Se requieren permisos de administrador.' });
  }
  next();
};

// Middleware para verificar que el usuario es administrador o empleado (staff)
const isStaff = (req, res, next) => {
  if (req.user.rol !== 'admin' && req.user.rol !== 'empleado') {
    return res.status(403).json({ error: 'Acceso denegado. Se requieren permisos de staff.' });
  }
  next();
};

// Middleware para verificar que el usuario es cliente
const isCliente = (req, res, next) => {
  if (req.user.rol !== 'cliente') {
    return res.status(403).json({ error: 'Acceso denegado. Solo para clientes.' });
  }
  next();
};

// Cuanto dura la sesion al iniciar. Los choferes del camion quedan con la sesion abierta en su celular
// (hasta un anio) y solo la pierden si la cierran ellos o si el administrador los da de baja.
const duracionSesion = (rol) => (rol === 'chofer' ? '365d' : '24h');

module.exports = { authMiddleware, isAdmin, isStaff, isCliente, duracionSesion };
