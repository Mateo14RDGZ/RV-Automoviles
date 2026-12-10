import { useState, useEffect, useCallback, useMemo } from 'react';
import { Wallet, FileSpreadsheet, ClipboardCheck, Download, Send, CheckCircle } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import { estaEnLinea } from '../../utils/conexion';
import { descargarExcelAuxilio, descargarExcelCompleto, puedeCompartirArchivos } from '../../utils/auxilioExcel';
import { restarMeses, rangoDelMes, importe, fechaCorta, textoCategoria, nombrePeriodo } from '../../utils/auxilioFormato';

const Tarjeta = ({ icono: Icono, titulo, children }) => (
  <div className="card p-4 md:p-5 hover:translate-y-0 flex flex-col">
    <div className="flex items-center gap-2 mb-3 text-gray-500 dark:text-gray-400">
      <Icono className="w-4 h-4" />
      <h3 className="text-base font-semibold">{titulo}</h3>
    </div>
    {children}
  </div>
);

// Lo primero que ve el administrador: lo que le deben, el Excel del mes pasado y lo que conviene revisar
const PanelControl = ({ ventana, config, showToast, onIr, onEditarItem, version = 0 }) => {
  const mesPrevio = restarMeses(ventana.mesActual, 1);
  const [pend, setPend] = useState(null);
  const [rev, setRev] = useState({ total: 0, items: [] });
  const [previo, setPrevio] = useState(null);
  const [verTodos, setVerTodos] = useState(false);
  const [trabajando, setTrabajando] = useState('');
  const compartir = useMemo(() => puedeCompartirArchivos(), []);

  const cargar = useCallback(async () => {
    const [p, r, m] = await Promise.allSettled([
      auxilioService.pendientes(),
      auxilioService.revisar(),
      auxilioService.reportes(rangoDelMes(mesPrevio))
    ]);
    if (p.status === 'fulfilled') setPend(p.value);
    if (r.status === 'fulfilled') setRev(r.value);
    if (m.status === 'fulfilled') setPrevio(m.value);
  }, [mesPrevio]);

  useEffect(() => { cargar(); }, [cargar, version]);

  const generar = async (clave, tipo, accion) => {
    if (!estaEnLinea()) { showToast('Para generar el Excel necesitás señal', 'error'); return; }
    setTrabajando(clave + accion);
    try {
      const { desde, hasta } = rangoDelMes(mesPrevio);
      let nombre;
      if (tipo === 'completo') {
        const [trabajos, gastos, resumen] = await Promise.all([
          auxilioService.trabajos({ desde, hasta }, { sinCache: true }), auxilioService.gastos({ desde, hasta }, { sinCache: true }), auxilioService.reportes({ desde, hasta }, { sinCache: true })
        ]);
        nombre = await descargarExcelCompleto({ trabajos, gastos, resumen, config, periodo: nombrePeriodo(mesPrevio), sufijo: mesPrevio, accion });
      } else {
        const trabajos = await auxilioService.trabajos({ tipo, desde, hasta }, { sinCache: true });
        nombre = await descargarExcelAuxilio({ tipo, trabajos, config: config[tipo] || {}, mes: mesPrevio, accion });
      }
      if (nombre) showToast(accion === 'compartir' ? 'Excel listo para enviar' : `Excel descargado: ${nombre}`, 'success');
    } catch (error) {
      showToast('No se pudo generar el Excel', 'error');
    } finally {
      setTrabajando('');
    }
  };

  const estaBien = async (item) => {
    try {
      await auxilioService.revisarOk(item.item, item.id);
      setRev((r) => {
        const items = r.items.filter((i) => !(i.item === item.item && i.id === item.id));
        return { total: items.length, items };
      });
      showToast('Listo, no te lo vuelvo a mostrar', 'success');
    } catch (error) {
      showToast(error.message || 'No se pudo marcar', 'error');
    }
  };

  const filasExcel = previo
    ? [
        { clave: 'seguro', tipo: 'seguro', texto: 'Seguros', cantidad: previo.porTipo.seguro.cantidad },
        { clave: 'particular', tipo: 'particular', texto: 'Particulares', cantidad: previo.porTipo.particular.cantidad },
        { clave: 'completo', tipo: 'completo', texto: 'Todo junto (con gastos)', cantidad: previo.ingresos.cantidad + previo.gastos.cantidad }
      ]
    : [];
  const itemsVisibles = verTodos ? rev.items : rev.items.slice(0, 4);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
        <Tarjeta icono={Wallet} titulo="Falta cobrar">
          {!pend ? (
            <div className="text-gray-400">...</div>
          ) : pend.cantidad === 0 ? (
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-semibold"><CheckCircle className="w-5 h-5" /> Está todo cobrado</div>
          ) : (
            <>
              <div className="text-3xl font-extrabold text-amber-700 dark:text-amber-400">{importe(pend.total)}</div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {pend.cantidad} {pend.cantidad === 1 ? 'viaje pendiente' : 'viajes pendientes'}
                {pend.masAntiguo ? ` · el más viejo del ${fechaCorta(pend.masAntiguo)}` : ''}
              </div>
              <div className="flex flex-wrap gap-2 mt-4">
                {pend.porTipo.seguro.cantidad > 0 && (
                  <button onClick={() => onIr('seguro', { cobro: 'pendientes' })} className="btn btn-secondary text-sm">Seguros ({pend.porTipo.seguro.cantidad}): {importe(pend.porTipo.seguro.total)}</button>
                )}
                {pend.porTipo.particular.cantidad > 0 && (
                  <button onClick={() => onIr('particular', { cobro: 'pendientes' })} className="btn btn-secondary text-sm">Particulares ({pend.porTipo.particular.cantidad}): {importe(pend.porTipo.particular.total)}</button>
                )}
              </div>
            </>
          )}
        </Tarjeta>

        <Tarjeta icono={ClipboardCheck} titulo={`Para revisar${rev.total ? ` (${rev.total})` : ''}`}>
          {rev.total === 0 ? (
            <div className="flex items-center gap-2 text-green-700 dark:text-green-400 font-semibold"><CheckCircle className="w-5 h-5" /> Todo en orden</div>
          ) : (
            <>
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {itemsVisibles.map((i) => (
                  <div key={i.clave} className="py-2.5 first:pt-0">
                    <div className="flex justify-between gap-2">
                      <div className="font-medium text-gray-900 dark:text-white truncate">{i.item === 'gasto' ? textoCategoria(i.titulo) : i.titulo}</div>
                      <div className="text-sm font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap">{importe(i.monto)}</div>
                    </div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{fechaCorta(i.fecha)} · {i.texto}</div>
                    <div className="flex gap-2 mt-2">
                      <button onClick={() => onEditarItem(i)} className="btn btn-secondary text-sm py-1.5">Corregir</button>
                      <button onClick={() => estaBien(i)} className="btn btn-secondary text-sm py-1.5">Está bien</button>
                    </div>
                  </div>
                ))}
              </div>
              {rev.items.length > 4 && (
                <button onClick={() => setVerTodos((v) => !v)} className="mt-3 text-sm font-medium text-primary-700 dark:text-primary-400 underline self-start">
                  {verTodos ? 'Ver menos' : `Ver los ${rev.items.length}`}
                </button>
              )}
            </>
          )}
        </Tarjeta>
        </div>

        <Tarjeta icono={FileSpreadsheet} titulo={`Excel de ${nombrePeriodo(mesPrevio)}`}>
          {!previo ? (
            <div className="text-gray-400">...</div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {filasExcel.map((f) => (
                <div key={f.clave} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 dark:text-white">{f.texto}</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400">{f.clave === 'completo' ? `${previo.ingresos.cantidad} ${previo.ingresos.cantidad === 1 ? 'viaje' : 'viajes'} y ${previo.gastos.cantidad} ${previo.gastos.cantidad === 1 ? 'gasto' : 'gastos'}` : `${f.cantidad} ${f.cantidad === 1 ? 'viaje' : 'viajes'}`}</div>
                  </div>
                  {f.cantidad === 0 ? (
                    <span className="text-sm text-gray-400 dark:text-gray-500 whitespace-nowrap">Sin movimientos</span>
                  ) : (
                    <>
                      <button
                        onClick={() => generar(f.clave, f.tipo, 'descargar')}
                        disabled={!!trabajando}
                        className="btn btn-secondary text-sm flex items-center gap-1.5 disabled:opacity-40 min-h-[44px]"
                        aria-label={`Descargar Excel de ${f.texto}`}
                      >
                        <Download className="w-4 h-4" /> {trabajando === f.clave + 'descargar' ? '...' : 'Descargar'}
                      </button>
                      {compartir && (
                        <button
                          onClick={() => generar(f.clave, f.tipo, 'compartir')}
                          disabled={!!trabajando}
                          className="btn btn-primary text-sm flex items-center justify-center gap-1.5 disabled:opacity-40 min-h-[44px]"
                          aria-label={`Enviar Excel de ${f.texto}`}
                          title="Enviar por WhatsApp, correo u otra aplicación"
                        >
                          <Send className="w-4 h-4" /> {trabajando === f.clave + 'compartir' ? '...' : 'Enviar'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </Tarjeta>
      </div>
    </div>
  );
};

export default PanelControl;
