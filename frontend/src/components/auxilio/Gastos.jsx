import { useState, useEffect, useMemo, useCallback } from 'react';
import { Pencil, Trash2, Fuel } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import Modal from '../Modal';
import ConfirmDialog from '../ConfirmDialog';
import SelectorMes from './SelectorMes';
import {
  hoy, rangoDelMes, fechaCorta, importe, categoriasParaEditar, textoCategoria, nombrePeriodo
} from '../../utils/auxilioFormato';

const FORM_VACIO = () => ({ fecha: hoy(), categoria: 'gasoil', monto: '', litros: '', descripcion: '' });

const Etiqueta = ({ children }) => (
  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{children}</label>
);

const Gastos = ({ esAdmin, ventana, showToast, version = 0 }) => {
  const [mes, setMes] = useState(ventana.mesActual);
  const [gastos, setGastos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [formAbierto, setFormAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO());
  const [guardando, setGuardando] = useState(false);
  const [aBorrar, setABorrar] = useState(null);

  // silencioso: se actualiza la lista sin mostrar el cargando y sin vaciarla si falla (por ejemplo, sin señal)
  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) { setCargando(true); setErrorCarga(''); }
    try {
      setGastos(await auxilioService.gastos(rangoDelMes(mes)));
      setErrorCarga('');
    } catch (error) {
      if (!silencioso) {
        setGastos([]);
        setErrorCarga(error.message || 'No se pudieron cargar los gastos');
      }
    } finally {
      if (!silencioso) setCargando(false);
    }
  }, [mes]);

  useEffect(() => { cargar(); }, [cargar]);
  // Casi en tiempo real: cuando alguien carga, corrige o borra algo, la lista se actualiza sola
  useEffect(() => { if (version > 0) cargar(true); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const totales = useMemo(() => {
    const gasoil = gastos.filter((g) => g.categoria === 'gasoil');
    return {
      total: gastos.reduce((s, g) => s + Number(g.monto || 0), 0),
      gasoil: gasoil.reduce((s, g) => s + Number(g.monto || 0), 0),
      litros: gasoil.reduce((s, g) => s + Number(g.litros || 0), 0)
    };
  }, [gastos]);

  const abrirEditar = (g) => {
    setEditando(g);
    setForm({ fecha: g.fecha, categoria: g.categoria, monto: g.monto ?? '', litros: g.litros ?? '', descripcion: g.descripcion || '' });
    setFormAbierto(true);
  };

  const cambiar = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    try {
      if (editando) {
        await auxilioService.editarGasto(editando.id, form);
        showToast('Gasto actualizado', 'success');
      } else {
        await auxilioService.crearGasto(form);
        showToast('Gasto guardado', 'success');
      }
      setFormAbierto(false);
      await cargar();
    } catch (error) {
      showToast(error.message || 'No se pudo guardar el gasto', 'error');
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    try {
      await auxilioService.borrarGasto(aBorrar.id);
      showToast('Gasto eliminado', 'success');
      await cargar();
    } catch (error) {
      showToast(error.message || 'No se pudo eliminar el gasto', 'error');
    }
  };

  const archivado = mes < ventana.primerMesActivo;
  const puedeEditar = esAdmin; // el administrador puede corregir y borrar todo, también lo archivado

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="card p-4 md:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <SelectorMes mes={mes} onChange={setMes} ventana={ventana} esAdmin={esAdmin} />
          {/* Los gastos nuevos se cargan con el botón "Nuevo gasto" de arriba; acá solo se corrigen */}
        </div>
        {archivado && (
          <div className="text-sm text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-4 py-3">
            Mes archivado (más de 3 meses). Como administrador podés corregir o eliminar lo que haga falta.
          </div>
        )}
      </div>

      {/* Los totales de dinero los ve solo el administrador */}
      {esAdmin && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        <div className="card p-4">
          <div className="text-sm text-gray-500 dark:text-gray-400">Gastos de {nombrePeriodo(mes)}</div>
          <div className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{importe(totales.total)}</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-1.5"><Fuel className="w-4 h-4" /> Gasoil</div>
          <div className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">{importe(totales.gasoil)}</div>
        </div>
        <div className="card p-4">
          <div className="text-sm text-gray-500 dark:text-gray-400">Litros cargados</div>
          <div className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">
            {new Intl.NumberFormat('es-UY', { maximumFractionDigits: 2 }).format(totales.litros)}
          </div>
        </div>
      </div>}

      {errorCarga ? (
        <div className="card p-6 text-center text-red-600 dark:text-red-400">{errorCarga}</div>
      ) : cargando ? (
        <div className="card p-10 flex justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
        </div>
      ) : gastos.length === 0 ? (
        <div className="card p-10 text-center text-gray-500 dark:text-gray-400">No hay gastos en {nombrePeriodo(mes)}.</div>
      ) : (
        <>
          <div className="card p-0 overflow-hidden hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-primary-700 text-white">
                  <tr>
                    {['Fecha', 'Categoría', 'Detalle', 'Litros', 'Monto', 'Cargado por', ...(puedeEditar ? [''] : [])].map((c, i) => (
                      <th key={i} className="px-3 py-3 text-left font-semibold whitespace-nowrap">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {gastos.map((g) => (
                    <tr key={g.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 text-gray-800 dark:text-gray-200">
                      <td className="px-3 py-3 whitespace-nowrap">{fechaCorta(g.fecha)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{textoCategoria(g.categoria)}</td>
                      <td className="px-3 py-3 break-words max-w-[16rem]">{g.descripcion || '-'}</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">{g.litros ? g.litros : '-'}</td>
                      <td className="px-3 py-3 text-right font-bold whitespace-nowrap">{importe(g.monto)}</td>
                      <td className="px-3 py-3 whitespace-nowrap">{g.cargadoPorNombre}</td>
                      {puedeEditar && (
                        <td className="px-3 py-3 whitespace-nowrap text-right">
                          <button onClick={() => abrirEditar(g)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700" title="Editar">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => setABorrar(g)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400" title="Eliminar">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="md:hidden space-y-3">
            {gastos.map((g) => (
              <div key={g.id} className="card p-4 space-y-1.5">
                <div className="flex justify-between items-start gap-2">
                  <div className="font-semibold text-gray-900 dark:text-white">{textoCategoria(g.categoria)}</div>
                  <div className="text-lg font-bold text-gray-900 dark:text-white">{importe(g.monto)}</div>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400">{fechaCorta(g.fecha)}{g.litros ? ` - ${g.litros} litros` : ''}</div>
                {g.descripcion && <div className="text-sm text-gray-700 dark:text-gray-300 break-words">{g.descripcion}</div>}
                <div className="text-xs text-gray-500 dark:text-gray-400">Cargado por {g.cargadoPorNombre}</div>
                {puedeEditar && (
                  <div className="flex gap-2 pt-1">
                    <button onClick={() => abrirEditar(g)} className="btn btn-secondary flex-1 flex items-center justify-center gap-1.5 py-2 text-sm">
                      <Pencil className="w-4 h-4" /> Editar
                    </button>
                    <button onClick={() => setABorrar(g)} className="btn btn-danger flex-1 flex items-center justify-center gap-1.5 py-2 text-sm">
                      <Trash2 className="w-4 h-4" /> Eliminar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      <Modal isOpen={formAbierto} onClose={() => setFormAbierto(false)} title={editando ? 'Editar gasto' : 'Nuevo gasto'} size="max-w-lg" hoja>
        <form onSubmit={guardar} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Etiqueta>Fecha</Etiqueta>
              <input type="date" value={form.fecha} min={esAdmin ? undefined : `${ventana.primerMesActivo}-01`} onChange={cambiar('fecha')} className="input" required />
            </div>
            <div>
              <Etiqueta>Categoría</Etiqueta>
              <select value={form.categoria} onChange={cambiar('categoria')} className="input">
                {categoriasParaEditar(form.categoria).map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
              </select>
            </div>
            <div>
              <Etiqueta>Monto $</Etiqueta>
              <input type="text" inputMode="decimal" value={form.monto} onChange={cambiar('monto')} className="input" placeholder="0" required />
            </div>
            {form.categoria === 'gasoil' && (
              <div>
                <Etiqueta>Litros</Etiqueta>
                <input type="text" inputMode="decimal" value={form.litros} onChange={cambiar('litros')} className="input" placeholder="0" />
              </div>
            )}
            <div className="sm:col-span-2">
              <Etiqueta>Detalle (opcional)</Etiqueta>
              <input type="text" value={form.descripcion} onChange={cambiar('descripcion')} className="input" maxLength={200} placeholder="Ej: YPF Trinidad, cambio de aceite" />
            </div>
          </div>
          <div className="ios-actions">
            <button type="button" onClick={() => setFormAbierto(false)} className="ios-btn ios-btn-gray" style={{ flex: '0 0 auto', minWidth: 112 }}>Cancelar</button>
            <button type="submit" disabled={guardando} className="ios-btn">
              {guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Guardar gasto'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!aBorrar}
        onClose={() => setABorrar(null)}
        onConfirm={borrar}
        title="Eliminar gasto"
        message={aBorrar ? `Se va a eliminar el gasto de ${textoCategoria(aBorrar.categoria).toLowerCase()} del ${fechaCorta(aBorrar.fecha)} por ${importe(aBorrar.monto)}.` : ''}
        confirmText="Eliminar"
        ios
      />
    </div>
  );
};

export default Gastos;
