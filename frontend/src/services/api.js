import axios from 'axios';
import { modoPruebaActivo } from '../utils/modoPrueba';
import { guardarEnCache, leerDeCache, sePuedeGuardar } from '../utils/cacheAuxilio';
import { marcarRed, marcarDatosViejos, limpiarDatosViejos } from '../utils/conexion';

// Obtener la URL de la API desde las variables de entorno
// En desarrollo: http://localhost:5000/api
// En producción: /api (ruta relativa)
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Validar que la URL sea válida
if (!API_URL.startsWith('http') && !API_URL.startsWith('/')) {
  console.error('❌ VITE_API_URL inválida:', API_URL);
  throw new Error(`URL de API inválida: ${API_URL}. Debe comenzar con http:// o /`);
}

console.log('🔗 API URL configurada:', API_URL);

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar el token a todas las peticiones
api.interceptors.request.use(
  (config) => {
    // Modo prueba (Shift+P): solo las llamadas del servicio de auxilio van marcadas como de prueba
    // (una carga pendiente guardada en el telefono lleva su propio modo, aunque ahora se este en otro)
    const usarPrueba = config.modoPrueba !== undefined ? config.modoPrueba : modoPruebaActivo();
    if (usarPrueba && String(config.url || '').startsWith('/auxilio')) {
      config.headers['X-Modo-Prueba'] = '1';
    }
    // Buscar el token en localStorage o sessionStorage
    const token = localStorage.getItem('token') || sessionStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
      console.log('🔐 Request con token a:', config.url);
    } else {
      console.warn('⚠️ Request sin token a:', config.url);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar errores de autenticación
const marcaDePrueba = (config) => (config.headers && (config.headers['X-Modo-Prueba'] === '1') ? 'p' : '');

api.interceptors.response.use(
  (response) => {
    const config = response.config || {};
    // El servidor respondio: hay conexion. Solo para auxilio se guarda una copia de lo ultimo que trajo.
    if (String(config.url || '').startsWith('/auxilio')) {
      marcarRed(true);
      if ((config.method || 'get') === 'get' && config.sinCache !== true && sePuedeGuardar(config.url)) {
        limpiarDatosViejos();
        guardarEnCache(config.url, config.params, marcaDePrueba(config), response.data);
      }
    }
    return response;
  },
  (error) => {
    const config = error.config || {};
    const enAuxilio = String(config.url || '').startsWith('/auxilio');
    // Sin respuesta del servidor (sin señal, sin internet o tiempo agotado). Solo auxilio usa la copia guardada en el telefono.
    if (!error.response && enAuxilio) {
      marcarRed(false);
      if ((config.method || 'get') === 'get' && config.sinCache !== true) {
        const copia = leerDeCache(config.url, config.params, marcaDePrueba(config));
        if (copia) {
          marcarDatosViejos(copia.t);
          return Promise.resolve({ data: copia.datos, status: 200, statusText: 'OK (guardado en el telefono)', headers: {}, config, request: {}, deCopia: true });
        }
      }
    }
    if (error.response?.status === 401) {
      // Limpiar ambos storages
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('rememberMe');
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      sessionStorage.removeItem('rememberMe');
      window.location.href = '/login';
    }
    // Normalizar el formato del error para evitar problemas con React
    const normalizedError = {
      message: error.response?.data?.error || error.response?.data?.message || error.message || 'Error desconocido',
      status: error.response?.status,
      data: error.response?.data,
      code: error.code
    };
    return Promise.reject(normalizedError);
  }
);

export default api;
