import { useState, useEffect } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import { estadoAvisos, activarAvisos, desactivarAvisos } from '../../utils/avisosPush';

// Activa o desactiva los avisos en este celular cuando un chofer carga algo
const AvisosCelular = ({ showToast }) => {
  const [estado, setEstado] = useState('cargando'); // cargando | no_config | no_soporta | bloqueado | activado | desactivado
  const [clave, setClave] = useState(null);
  const [trabajando, setTrabajando] = useState(false);

  useEffect(() => {
    let vigente = true;
    (async () => {
      let config = { disponible: false };
      try { config = await auxilioService.pushClave(); } catch { /* sin servidor: queda desactivado */ }
      if (!vigente) return;
      if (!config.disponible) { setEstado('no_config'); return; }
      setClave(config.clave);
      setEstado(await estadoAvisos());
    })();
    return () => { vigente = false; };
  }, []);

  const alternar = async () => {
    setTrabajando(true);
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
      showToast?.('No se pudieron activar los avisos', 'error');
    } finally {
      setTrabajando(false);
    }
  };

  const textos = {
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
        </div>
      </div>
      {(estado === 'activado' || estado === 'desactivado') && (
        <button onClick={alternar} disabled={trabajando} className={`btn ${estado === 'activado' ? 'btn-secondary' : 'btn-primary'} disabled:opacity-50`}>
          {trabajando ? 'Un momento...' : estado === 'activado' ? 'Desactivar avisos' : 'Activar avisos'}
        </button>
      )}
    </div>
  );
};

export default AvisosCelular;
