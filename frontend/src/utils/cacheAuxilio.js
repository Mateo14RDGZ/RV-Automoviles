// Copia en el telefono de lo ultimo que trajo el servidor para el servicio de auxilio,
// para poder seguir viendo viajes y gastos cuando no hay señal. Solo se usa para auxilio: el resto de la app no guarda nada.
const PREFIJO = 'auxcache:';
const MAX_ENTRADAS = 80;

const usuarioId = () => {
  try {
    const crudo = localStorage.getItem('user') || sessionStorage.getItem('user');
    return crudo ? JSON.parse(crudo).id : null;
  } catch { return null; }
};

const clave = (url, params, marca) => {
  const ordenados = params ? Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&') : '';
  return `${PREFIJO}${usuarioId()}:${marca || ''}:${url}?${ordenados}`;
};

// Pantallas que no tiene sentido guardar (se consultan seguido y no sirven sin conexion)
const NO_GUARDAR = ['/auxilio/cambios', '/auxilio/push'];
export const sePuedeGuardar = (url) => String(url || '').startsWith('/auxilio') && !NO_GUARDAR.some((p) => String(url).startsWith(p));

const limpiarViejas = () => {
  try {
    const claves = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIJO)) claves.push(k);
    }
    if (claves.length <= MAX_ENTRADAS) return;
    const conFecha = claves.map((k) => { try { return [k, JSON.parse(localStorage.getItem(k)).t || 0]; } catch { return [k, 0]; } });
    conFecha.sort((a, b) => a[1] - b[1]).slice(0, claves.length - MAX_ENTRADAS).forEach(([k]) => localStorage.removeItem(k));
  } catch { /* sin almacenamiento: no se guarda */ }
};

export const guardarEnCache = (url, params, marca, datos) => {
  if (!sePuedeGuardar(url) || usuarioId() === null) return;
  const k = clave(url, params, marca);
  const valor = JSON.stringify({ t: Date.now(), datos });
  try {
    localStorage.setItem(k, valor);
  } catch {
    // sin lugar: se borra lo mas viejo y se reintenta una vez
    try { limpiarViejas(); localStorage.setItem(k, valor); } catch { /* no se pudo guardar */ }
    return;
  }
  limpiarViejas();
};

export const leerDeCache = (url, params, marca) => {
  if (!sePuedeGuardar(url) || usuarioId() === null) return null;
  try {
    const crudo = localStorage.getItem(clave(url, params, marca));
    return crudo ? JSON.parse(crudo) : null; // { t, datos }
  } catch { return null; }
};

// Al cerrar sesion se borra la copia de esa cuenta
export const borrarCacheDeUsuario = (id) => {
  try {
    const prefijo = `${PREFIJO}${id}:`;
    const aBorrar = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefijo)) aBorrar.push(k);
    }
    aBorrar.forEach((k) => localStorage.removeItem(k));
  } catch { /* nada */ }
};
