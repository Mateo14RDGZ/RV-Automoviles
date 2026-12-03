import { useState, useEffect, useCallback } from 'react';
import { Bell } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import { usePolling } from '../../utils/usePolling';

const CLAVE = 'auxilio-visto';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (valor) => { try { localStorage.setItem(CLAVE, valor); } catch { /* sin almacenamiento: vuelve a avisar */ } };

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// "Desde tu última visita: Bruno cargó 3 viajes y 1 gasto"
const NovedadesBanner = ({ onVer, version = 0 }) => {
  const [nov, setNov] = useState(null);

  const cargar = useCallback(async () => {
    try { setNov(await auxilioService.novedades(leer())); } catch { /* sin conexión: no se muestra nada */ }
  }, []);
  useEffect(() => { cargar(); }, [cargar, version]);
  usePolling(cargar, 60000);

  if (!nov || nov.viajes + nov.gastos === 0) return null;

  const detalle = nov.personas
    .map((p) => {
      const partes = [];
      if (p.viajes) partes.push(plural(p.viajes, 'viaje', 'viajes'));
      if (p.gastos) partes.push(plural(p.gastos, 'gasto', 'gastos'));
      return `${p.nombre} cargó ${partes.join(' y ')}`;
    })
    .join(' · ');

  const entendido = () => { guardar(nov.ahora); setNov(null); };

  return (
    <div className="rounded-lg border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-900/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-start gap-3 flex-1 min-w-0">
        <Bell className="w-5 h-5 mt-0.5 text-primary-600 dark:text-primary-400 flex-shrink-0" />
        <div className="min-w-0">
          <div className="font-semibold text-gray-900 dark:text-white">Novedades desde tu última visita</div>
          <div className="text-sm text-gray-700 dark:text-gray-300 break-words">{detalle}</div>
        </div>
      </div>
      <div className="flex gap-2">
        {nov.viajes > 0 && <button onClick={() => { entendido(); onVer?.(); }} className="btn btn-primary flex-1 sm:flex-none">Ver</button>}
        <button onClick={entendido} className="btn btn-secondary flex-1 sm:flex-none">Entendido</button>
      </div>
    </div>
  );
};

export default NovedadesBanner;
