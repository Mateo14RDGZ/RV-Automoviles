import api from './api';

export const authService = {
  login: async (email, password) => {
    const response = await api.post('/auth/login', { email, password });
    return response.data;
  },

  register: async (nombre, email, password) => {
    const response = await api.post('/auth/register', { nombre, email, password });
    return response.data;
  },

  verify: async () => {
    const response = await api.get('/auth/verify');
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

export const autosService = {
  getAll: async (params) => {
    const response = await api.get('/autos', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/autos/${id}`);
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/autos', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/autos/${id}`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/autos/${id}`);
    return response.data;
  },
};

export const clientesService = {
  getAll: async (params) => {
    const response = await api.get('/clientes', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/clientes/${id}`);
    return response.data;
  },

  getCredencialesParaEnvio: async (id) => {
    const response = await api.get(`/clientes/${id}/credenciales-para-envio`);
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/clientes', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/clientes/${id}`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/clientes/${id}`);
    return response.data;
  },
};

export const pagosService = {
  getAll: async (params = {}) => {
    console.log('🔍 pagosService.getAll - Llamando API con params:', params);
    const response = await api.get('/pagos', { params });
    console.log('✅ pagosService.getAll - Respuesta:', {
      status: response.status,
      dataType: typeof response.data,
      isArray: Array.isArray(response.data),
      length: Array.isArray(response.data) ? response.data.length : 'N/A'
    });
    return response.data;
  },

  getProximosVencimientos: async () => {
    const response = await api.get('/pagos/proximos-vencimientos');
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/pagos', data);
    return response.data;
  },

  generarCuotas: async (data) => {
    const response = await api.post('/pagos/generar-cuotas', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/pagos/${id}`, data);
    return response.data;
  },

  devolverCuota: async (id) => {
    const response = await api.put(`/pagos/${id}/devolver-cuota`);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/pagos/${id}`);
    return response.data;
  },
};

export const dashboardService = {
  getStats: async () => {
    const response = await api.get('/dashboard/stats');
    return response.data;
  },
};

export const recibosService = {
  obtener: async (pagoId) => {
    const response = await api.get(`/pagos/${pagoId}/recibo`);
    return response.data;
  },
};

export const comprobantesService = {
  subir: async (pagoId, archivoBase64, tipoArchivo) => {
    const response = await api.post('/comprobantes', {
      pagoId,
      archivoBase64,
      tipoArchivo
    });
    return response.data;
  },

  // Las listas se piden sin el contenido de los archivos (pesado); cada archivo se pide al abrirlo.
  getNotificaciones: async (params = {}) => {
    const response = await api.get('/comprobantes/notificaciones', { params: { ...params, sinArchivo: true } });
    return response.data;
  },

  getArchivo: async (id) => {
    const response = await api.get(`/comprobantes/${id}/archivo`, { responseType: 'blob' });
    return response.data;
  },

  marcarVisto: async (id, visto = true) => {
    const response = await api.put(`/comprobantes/${id}/visto`, { visto });
    return response.data;
  },

  actualizarEstado: async (id, estado, notas = null, montoPagado = null) => {
    const body = { estado, notas };
    if (montoPagado !== null) {
      body.montoPagado = montoPagado;
    }
    const response = await api.put(`/comprobantes/${id}/estado`, body);
    return response.data;
  },

  getByPago: async (pagoId) => {
    const response = await api.get(`/comprobantes/pago/${pagoId}`, { params: { sinArchivo: true } });
    return response.data;
  },
};
export const auxilioService = {
  yo: async () => (await api.get('/auxilio/yo')).data,
  trabajos: async (params, opts) => (await api.get('/auxilio/trabajos', { params, ...opts })).data,
  crearTrabajo: async (data) => (await api.post('/auxilio/trabajos', data)).data,
  editarTrabajo: async (id, data) => (await api.put(`/auxilio/trabajos/${id}`, data)).data,
  borrarTrabajo: async (id) => (await api.delete(`/auxilio/trabajos/${id}`)).data,
  sugerencias: async () => (await api.get('/auxilio/sugerencias')).data,
  pendientes: async () => (await api.get('/auxilio/pendientes')).data,
  revisar: async () => (await api.get('/auxilio/revisar')).data,
  revisarOk: async (item, id) => (await api.put(`/auxilio/revisar/${item}/${id}/ok`)).data,
  novedades: async (desde) => (await api.get('/auxilio/novedades', { params: desde ? { desde } : {} })).data,
  cobroEnLote: async (ids, cobrado) => (await api.put('/auxilio/trabajos/cobro', { ids, cobrado })).data,
  cambios: async () => (await api.get('/auxilio/cambios')).data,
  borrarPrueba: async () => (await api.delete('/auxilio/prueba')).data,
  pushClave: async () => (await api.get('/auxilio/push/clave')).data,
  pushSuscribir: async (suscripcion) => (await api.post('/auxilio/push/suscribir', suscripcion)).data,
  pushDesuscribir: async (endpoint) => (await api.post('/auxilio/push/desuscribir', { endpoint })).data,
  gastos: async (params, opts) => (await api.get('/auxilio/gastos', { params, ...opts })).data,
  crearGasto: async (data) => (await api.post('/auxilio/gastos', data)).data,
  editarGasto: async (id, data) => (await api.put(`/auxilio/gastos/${id}`, data)).data,
  borrarGasto: async (id) => (await api.delete(`/auxilio/gastos/${id}`)).data,
  reportes: async (params, opts) => (await api.get('/auxilio/reportes', { params, ...opts })).data,
  config: async (opts) => (await api.get('/auxilio/config', { ...opts })).data,
  guardarConfig: async (tipo, data) => (await api.put(`/auxilio/config/${tipo}`, data)).data,
  choferes: async () => (await api.get('/auxilio/choferes')).data,
  crearChofer: async (data) => (await api.post('/auxilio/choferes', data)).data,
  cambiarPasswordChofer: async (usuarioId, password) =>
    (await api.put(`/auxilio/choferes/${usuarioId}/password`, { password })).data,
  borrarChofer: async (usuarioId, conDatos = false) =>
    (await api.delete(`/auxilio/choferes/${usuarioId}`, { params: conDatos ? { conDatos: 'true' } : {} })).data,
};
