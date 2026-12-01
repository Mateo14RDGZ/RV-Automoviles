// Avisos al celular del administrador cuando un chofer carga un viaje o un gasto (notificaciones push).
// Necesita las claves VAPID en las variables de entorno: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y
// (opcional) VAPID_SUBJECT. Sin ellas, los avisos quedan desactivados y el resto funciona igual.

const crearPush = (prisma, { enviar, entorno = process.env } = {}) => {
  const clavePublica = entorno.VAPID_PUBLIC_KEY || null;
  const clavePrivada = entorno.VAPID_PRIVATE_KEY || null;
  const disponible = !!(clavePublica && clavePrivada);

  // El envio real usa la biblioteca web-push; en las pruebas se inyecta uno falso
  let emisor = enviar || null;
  if (!emisor && disponible) {
    try {
      const webpush = require('web-push');
      webpush.setVapidDetails(entorno.VAPID_SUBJECT || 'mailto:admin@rvautomoviles.com', clavePublica, clavePrivada);
      emisor = (suscripcion, carga) => webpush.sendNotification(suscripcion, carga);
    } catch (error) {
      console.error('No se pudo cargar web-push:', error.message);
    }
  }

  const suscribir = async (usuarioId, { endpoint, keys }) => {
    if (typeof endpoint !== 'string' || !endpoint.startsWith('https://') || endpoint.length > 1000) throw new Error('Suscripción inválida');
    if (!keys || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string') throw new Error('Suscripción inválida');
    return prisma.pushSuscripcion.upsert({
      where: { endpoint },
      create: { usuarioId, endpoint, p256dh: keys.p256dh, auth: keys.auth },
      update: { usuarioId, p256dh: keys.p256dh, auth: keys.auth }
    });
  };

  const desuscribir = (usuarioId, endpoint) => prisma.pushSuscripcion.deleteMany({ where: { usuarioId, endpoint } });

  // Avisa a todos los celulares suscriptos. Nunca lanza error: un aviso que falla no debe frenar la carga.
  const avisarAdmins = async ({ titulo, cuerpo, url = '/auxilio' }) => {
    if (!disponible || !emisor) return { enviados: 0 };
    try {
      const suscripciones = await prisma.pushSuscripcion.findMany();
      const carga = JSON.stringify({ titulo, cuerpo, url });
      let enviados = 0;
      await Promise.all(
        suscripciones.map(async (s) => {
          try {
            await emisor({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga);
            enviados += 1;
          } catch (error) {
            // El celular dejó de recibir avisos (desinstaló la app o revocó el permiso): se olvida
            if (error && (error.statusCode === 404 || error.statusCode === 410)) {
              await prisma.pushSuscripcion.deleteMany({ where: { endpoint: s.endpoint } }).catch(() => {});
            } else {
              console.error('No se pudo enviar el aviso:', error && error.message);
            }
          }
        })
      );
      return { enviados };
    } catch (error) {
      console.error('No se pudieron enviar los avisos:', error && error.message);
      return { enviados: 0 };
    }
  };

  return { disponible, clavePublica, suscribir, desuscribir, avisarAdmins };
};

module.exports = { crearPush };
