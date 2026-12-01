import { mesesActivos, restarMeses, nombrePeriodo } from '../../utils/auxilioFormato';

// Elige el mes a ver: los ultimos 3 meses son los activos; los anteriores estan archivados
// (solo lectura) y los ve unicamente el administrador.
const SelectorMes = ({ mes, onChange, ventana, esAdmin }) => {
  const activos = mesesActivos(ventana);
  const ultimoArchivado = restarMeses(ventana.primerMesActivo, 1);
  const enArchivo = mes < ventana.primerMesActivo;

  return (
    <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
      <div className="sm:w-56">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mes</label>
        <select
          value={enArchivo ? 'archivo' : mes}
          onChange={(e) => onChange(e.target.value === 'archivo' ? ultimoArchivado : e.target.value)}
          className="input"
        >
          {activos.map((m) => (
            <option key={m} value={m}>{nombrePeriodo(m)}</option>
          ))}
          {esAdmin && <option value="archivo">Archivo (meses anteriores)</option>}
        </select>
      </div>
      {enArchivo && (
        <div className="sm:w-48">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mes archivado</label>
          <input
            type="month"
            value={mes}
            max={ultimoArchivado}
            onChange={(e) => e.target.value && onChange(e.target.value <= ultimoArchivado ? e.target.value : ultimoArchivado)}
            className="input"
          />
        </div>
      )}
    </div>
  );
};

export default SelectorMes;
