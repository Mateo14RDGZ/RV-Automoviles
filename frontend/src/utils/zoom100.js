// Atajo Shift+M: dejar la app como se ve al 100% de zoom.
// Una pagina web no puede cambiar el zoom del navegador, pero si puede compensarlo: se mide en que zoom esta
// el navegador (ancho de la ventana / ancho de la pagina) y se aplica el zoom inverso a la pagina.
export const CLAVE_ZOOM = 'rv-zoom100';

// Zooms que ofrecen los navegadores (Ctrl +/-)
const PASOS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];

// Zoom actual del navegador, o null si no se puede medir con seguridad (por ejemplo, con las herramientas de desarrollo abiertas)
export const medirZoomNavegador = (win) => {
  const exterior = Number(win?.outerWidth);
  const interior = Number(win?.innerWidth);
  if (!(exterior > 0) || !(interior > 0)) return null;
  const razon = exterior / interior;
  let mejor = null;
  for (const paso of PASOS) {
    if (Math.abs(razon - paso) / paso <= 0.04 && (mejor === null || Math.abs(razon - paso) < Math.abs(razon - mejor))) mejor = paso;
  }
  return mejor;
};

// Aplica la compensacion. Devuelve { estado: 'ya-estaba' | 'compensado' | 'no-se-pudo', zoom }
export const aplicarZoom100 = (win, doc) => {
  const zoom = medirZoomNavegador(win);
  if (zoom === null) return { estado: 'no-se-pudo', zoom: null };
  if (zoom === 1) {
    doc.documentElement.style.zoom = '';
    return { estado: 'ya-estaba', zoom };
  }
  doc.documentElement.style.zoom = String(Math.round((1 / zoom) * 10000) / 10000);
  return { estado: 'compensado', zoom };
};

export const quitarZoom100 = (doc) => { doc.documentElement.style.zoom = ''; };

const leer = () => { try { return localStorage.getItem(CLAVE_ZOOM) === '1'; } catch { return false; } };
const guardar = (activo) => { try { if (activo) localStorage.setItem(CLAVE_ZOOM, '1'); else localStorage.removeItem(CLAVE_ZOOM); } catch { /* sin almacenamiento: no se recuerda */ } };
export const zoom100Activo = leer;
export const recordarZoom100 = guardar;
