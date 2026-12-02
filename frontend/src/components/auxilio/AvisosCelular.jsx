import { useState, useEffect } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import { estadoAvisos, activarAvisos, desactivarAvisos } from '../../utils/avisosPush';

// Activa o desactiva los avisos en este celular cuando un chofer carga algo
const AvisosCelular = ({ showToast }) => {
  const [estado, setEstado] = useState('cargando'); // cargando | error_red | no_config | no_soporta | bloqueado | activado | desactivado
  const [clave, setClave] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [detalle, setDetalle] = useState('');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setEstado('cargando');
    // Seguro contra cuelgues: pase lo que pase, a los 12 segundos la pantalla muestra algo con un botón
    const seguro = setTimeout(() => { if (vigente) setEstado((e) => (e === 'cargando' ? 'desactivado' : e)); }, 12000);
    (async () => {
      let config = null;
      try { config = await auxilioService.pushClave(); } catch { /* se informa abajo */ }
      if (!vigente) return;
      if (config === null) { setEstado('error_red'); return; }
      if (!config.disponible) { setEstado('no_config'); return; }
      setClave(config.clave);
      const nuevo = await estadoAvisos();
      if (vigente) setEstado(nuevo);
    })();
    return () => { vigente = false; clearTimeout(seguro); };
  }, [intento]);

  const alternar = async () => {
    setTrabajando(true);
    setDetalle('');
    try {
      if (estado === 'activado') {
        setEstado(await desactivarAvisos());
        showToast?.('Avisos desactivados en este celular', 'success');
      } else {
        const nuevo = await activarAvisos(clave);
        setEstado(nuevo);
        showToast?.(nuevo === 'activado' ? 'Avisos activados: te avisamos cuando se cargue algo' : 'No se pudieron activar: el navegador bloqueó los avisos', nuevo === 'activado' ? 'success' : 'error');
      }
    } catch (error) {
      setDetalle(error?.message || 'Error desconocido');
      showToast?.('No se pudieron activar los avisos', 'error');
    } finally {
      setTrabajando(false);
    }
  };

  const textos = {
    error_red: 'No se pudo consultar al servidor. Revisá la conexión y volvé a intentar.',
    no_config: 'Los avisos todavía no están configurados en el servidor.',
    no_soporta: 'Este navegador no permite avisos. En iPhone hay que instalar la app en la pantalla de inicio.',
    bloqueado: 'Los avisos están bloqueados en este navegador. Activalos desde los ajustes del navegador.',
    activado: 'Te avisamos en este celular cuando un chofer cargue o modifique un viaje o un gasto.',
    desactivado: 'Activá los avisos para enterarte al instante cuando un chofer cargue algo.',
    cargando: ''
  };

  return (
    <div className="card p-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:translate-y-0">
      <div className="flex items-start gap-3 flex-1 min-w-0">
        {estado === 'activado' ? <Bell className="w-5 h-5 mt-0.5 text-primary-600 dark:text-primary-400 flex-shrink-0" /> : <BellOff className="w-5 h-5 mt-0.5 text-gray-400 flex-shrink-0" />}
        <div className="min-w-0">
          <div className="font-semibold text-gray-900 dark:text-white">Avisos en este celular: {estado === 'activado' ? 'activados' : estado === 'cargando' ? '...' : 'desactivados'}</div>
          <div className="text-sm text-gray-600 dark:text-gray-400">{textos[estado]}</div>
          {detalle && <div className="text-sm text-red-600 dark:text-red-400 mt-1 break-words">Motivo: {detalle}</div>}
        </div>
      </div>
      {estado === 'error_red' && (
        <button onClick={() => setIntento((n) => n + 1)} className="btn btn-primary min-h-[44px]">Reintentar</button>
      )}
      {(estado === 'activado' || estado === 'desactivado') && (
        <button onClick={alternar} disabled={trabajando} className={`btn min-h-[44px] ${estado === 'activado' ? 'btn-secondary' : 'btn-primary'} disabled:opacity-50`}>
          {trabajando ? 'Un momento...' : estado === 'activado' ? 'Desactivar avisos' : 'Activar avisos'}
        </button>
      )}
    </div>
  );
};

export default AvisosCelular;
