import { useState, useEffect, useCallback, useRef } from 'react';
import { TrendingUp, TrendingDown, Wallet, Fuel, FileSpreadsheet } from 'lucide-react';
import { auxilioService } from '../../services/apiServices';
import { estaEnLinea } from '../../utils/conexion';
import SelectorMes from './SelectorMes';
import { descargarExcelCompleto } from '../../utils/auxilioExcel';
import {
  rangoDelMes, rangoEntreMeses, importe, porcentaje, textoCategoria, nombrePeriodo
} from '../../utils/auxilioFormato';

const MODOS = [
  { id: 'mes', texto: 'Un mes' },
  { id: 'tres', texto: 'Últimos 3 meses' },
  { id: 'anio', texto: 'Todo el año' }
];

const Barra = ({ valor, maximo, color }) => (
  <div className="h-2.5 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
    <div className={`h-full rounded-full ${color}`} style={{ width: `${maximo > 0 ? Math.max(2, (valor / maximo) * 100) : 0}%` }} />
  </div>
);

const Caja = ({ titulo, children }) => (
  <div className="card p-4 md:p-6 hover:translate-y-0">
    <h3 className="text-base font-bold text-gray-900 dark:text-white mb-3">{titulo}</h3>
    {children}
  </div>
);

const Fila = ({ etiqueta, valor, fuerte }) => (
  <div className="flex justify-between gap-3 py-1.5 text-sm">
    <span className="text-gray-600 dark:text-gray-400">{etiqueta}</span>
    <span className={`text-gray-900 dark:text-white ${fuerte ? 'font-bold' : 'font-medium'}`}>{valor}</span>
  </div>
);

const Reportes = ({ ventana, showToast, version = 0 }) => {
  const ultimoRango = useRef(null);
  const hayDatos = useRef(false);
  const [modo, setModo] = useState('mes');
  const [verDetalle, setVerDetalle] = useState(false);
  const [mes, setMes] = useState(ventana.mesActual);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [exportando, setExportando] = useState(false);

  const rango = useCallback(() => {
    if (modo === 'tres') return rangoEntreMeses(ventana.primerMesActivo, ventana.mesActual);
    if (modo === 'anio') {
      const anio = mes.slice(0, 4);
      return { desde: `${anio}-01-01`, hasta: `${anio}-12-31` };
    }
    return rangoDelMes(mes);
  }, [modo, mes, ventana]);

  useEffect(() => {
    let vigente = true;
    // Si solo cambio la version (alguien cargo algo), se actualizan los numeros sin mostrar el cargando
    const esRecarga = ultimoRango.current === rango && hayDatos.current;
    ultimoRango.current = rango;
    if (!esRecarga) { setCargando(true); setErrorCarga(''); }
    auxilioService
      .reportes(rango())
      .then((d) => { if (vigente) { setDatos(d); hayDatos.current = true; setErrorCarga(''); } })
      .catch((error) => {
        if (!vigente || esRecarga) return;
        setDatos(null);
        hayDatos.current = false;
        setErrorCarga(error.message || 'No se pudo armar el reporte');
      })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [rango, version]);

  const titulo =
    modo === 'tres'
      ? `${nombrePeriodo(ventana.primerMesActivo)} a ${nombrePeriodo(ventana.mesActual)}`
      : modo === 'anio'
        ? `año ${mes.slice(0, 4)}`
        : nombrePeriodo(mes);

  // Excel con todo junto del periodo elegido: resumen, seguros, particulares y gastos
  const descargarCompleto = async () => {
    if (!estaEnLinea()) { showToast?.('Para generar el Excel necesitás señal', 'error'); return; }
    setExportando(true);
    try {
      const r = rango();
      const sin = { sinCache: true };
      const [trabajos, gastos, config, resumen] = await Promise.all([
        auxilioService.trabajos(r, sin), auxilioService.gastos(r, sin), auxilioService.config(sin), auxilioService.reportes(r, sin)
      ]);
      if (trabajos.length === 0 && gastos.length === 0) {
        showToast?.('No hay viajes ni gastos en este período', 'error');
        return;
      }
      const sufijo = modo === 'tres' ? `${ventana.primerMesActivo}_a_${ventana.mesActual}` : modo === 'anio' ? mes.slice(0, 4) : mes;
      const nombre = await descargarExcelCompleto({ trabajos, gastos, resumen, config, periodo: titulo, sufijo });
      showToast?.(`Excel descargado: ${nombre}`, 'success');
    } catch (error) {
      showToast?.('No se pudo generar el Excel', 'error');
    } finally {
      setExportando(false);
    }
  };

  const sinDatos = datos && datos.ingresos.cantidad === 0 && datos.gastos.cantidad === 0;
  const maxGasto = datos ? Math.max(0, ...datos.gastos.porCategoria.map((c) => c.total)) : 0;
  const maxMes = datos ? Math.max(0, ...datos.porMes.flatMap((m) => [m.ingresos, m.gastos])) : 0;

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="space-y-3 pt-2">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Reporte de {titulo}</h2>
        <div className="flex flex-col lg:flex-row lg:items-end gap-3 lg:gap-4">
          <div className="ios-seg ios-seg-scroll lg:w-auto lg:min-w-[22rem]" role="group" aria-label="Período del reporte">
            {MODOS.map((m) => (
              <button key={m.id} onClick={() => setModo(m.id)} aria-pressed={modo === m.id}>
                {m.texto}
              </button>
            ))}
          </div>
          {modo === 'mes' && <SelectorMes mes={mes} onChange={setMes} ventana={ventana} esAdmin />}
          {modo === 'anio' && (
            <div className="lg:w-40">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Año</label>
              <select value={mes.slice(0, 4)} onChange={(e) => setMes(`${e.target.value}-${mes.slice(5)}`)} className="input">
                {Array.from({ length: 4 }, (_, i) => Number(ventana.mesActual.slice(0, 4)) - i).map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          )}
          <button
            onClick={descargarCompleto}
            disabled={exportando || cargando}
            className="btn btn-primary flex items-center justify-center gap-2 disabled:opacity-50 min-h-[44px] lg:ml-auto"
            title="Resumen, viajes de seguros y particulares, y gastos del período elegido, en un solo archivo"
          >
            <FileSpreadsheet className="w-4 h-4" /> {exportando ? 'Generando...' : 'Descargar Excel completo'}
          </button>
        </div>
      </div>

      {errorCarga ? (
        <div className="card p-6 text-center text-red-600 dark:text-red-400">{errorCarga}</div>
      ) : cargando || !datos ? (
        <div className="card p-10 flex justify-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
        </div>
      ) : sinDatos ? (
        <div className="card p-6 text-center text-gray-500 dark:text-gray-400">No hay movimientos en este período.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
            <div className="card p-4 md:p-5">
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"><TrendingUp className="w-4 h-4" /> Ganado en viajes</div>
              <div className="text-2xl md:text-3xl font-bold text-green-700 dark:text-green-400 mt-1">{importe(datos.ingresos.total)}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{datos.ingresos.cantidad} {datos.ingresos.cantidad === 1 ? 'viaje' : 'viajes'}</div>
            </div>
            <div className="card p-4 md:p-5">
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"><TrendingDown className="w-4 h-4" /> Gastado</div>
              <div className="text-2xl md:text-3xl font-bold text-red-700 dark:text-red-400 mt-1">{importe(datos.gastos.total)}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{datos.gastos.cantidad} {datos.gastos.cantidad === 1 ? 'gasto' : 'gastos'}</div>
            </div>
            <div className="card p-4 md:p-5">
              <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"><Wallet className="w-4 h-4" /> Resultado</div>
              <div className={`text-2xl md:text-3xl font-bold mt-1 ${datos.balance >= 0 ? 'text-primary-700 dark:text-primary-400' : 'text-red-700 dark:text-red-400'}`}>
                {importe(datos.balance)}
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-400">{datos.balance >= 0 ? 'Ganancia' : 'Pérdida'} del período</div>
            </div>
          </div>

          <button
            onClick={() => setVerDetalle((v) => !v)}
            aria-expanded={verDetalle}
            className="min-h-[44px] px-1 text-sm font-medium text-primary-700 dark:text-primary-400 inline-flex items-center gap-1.5"
          >
            {verDetalle ? 'Ocultar el detalle' : 'Ver el detalle completo'}
            <span aria-hidden="true">{verDetalle ? '▲' : '▼'}</span>
          </button>

          {verDetalle && (
          <div className="space-y-4 md:space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-4">
            <Caja titulo="Detalle de lo ganado">
              <Fila etiqueta={`Seguros (${datos.porTipo.seguro.cantidad} ${datos.porTipo.seguro.cantidad === 1 ? 'viaje' : 'viajes'})`} valor={importe(datos.porTipo.seguro.total)} />
              <Fila etiqueta={`Particulares (${datos.porTipo.particular.cantidad} ${datos.porTipo.particular.cantidad === 1 ? 'viaje' : 'viajes'})`} valor={importe(datos.porTipo.particular.total)} />
              <div className="border-t border-gray-200 dark:border-gray-700 my-2" />
              <Fila etiqueta="Movidas" valor={importe(datos.ingresos.movida)} />
              <Fila etiqueta="Km extras" valor={importe(datos.ingresos.kmExtras)} />
              <Fila etiqueta="Otros" valor={importe(datos.ingresos.otros)} />
              <Fila etiqueta="Viajes con peajes" valor={datos.ingresos.conPeajes} />
            </Caja>

            <Caja titulo="Gasoil">
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-sm mb-2"><Fuel className="w-4 h-4" /> Combustible del camión</div>
              <Fila etiqueta="Total gastado" valor={importe(datos.gastos.gasoil.total)} fuerte />
              <Fila etiqueta="Litros cargados" valor={new Intl.NumberFormat('es-UY', { maximumFractionDigits: 2 }).format(datos.gastos.gasoil.litros)} />
              <Fila etiqueta="Precio promedio por litro" valor={datos.gastos.gasoil.precioPorLitro === null ? '-' : importe(datos.gastos.gasoil.precioPorLitro)} />
              <Fila etiqueta="Parte de los gastos" valor={porcentaje(datos.gastos.gasoil.total, datos.gastos.total)} />
              <Fila etiqueta="Parte de lo ganado" valor={porcentaje(datos.gastos.gasoil.total, datos.ingresos.total)} />
            </Caja>
          </div>

          <Caja titulo="Gastos por categoría">
            {datos.gastos.porCategoria.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">No hay gastos en este período.</p>
            ) : (
              <div className="space-y-3">
                {datos.gastos.porCategoria.map((c) => (
                  <div key={c.categoria}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-gray-700 dark:text-gray-300">{textoCategoria(c.categoria)}</span>
                      <span className="font-medium text-gray-900 dark:text-white">{importe(c.total)} ({porcentaje(c.total, datos.gastos.total)})</span>
                    </div>
                    <Barra valor={c.total} maximo={maxGasto} color="bg-amber-500" />
                  </div>
                ))}
              </div>
            )}
          </Caja>

          {datos.porMes.length > 1 && (
            <Caja titulo="Mes a mes">
              <div className="space-y-4">
                {datos.porMes.map((m) => (
                  <div key={m.mes}>
                    <div className="flex flex-wrap justify-between gap-2 text-sm mb-1.5">
                      <span className="font-medium text-gray-800 dark:text-gray-200">{nombrePeriodo(m.mes)}</span>
                      <span className={m.balance >= 0 ? 'text-green-700 dark:text-green-400 font-medium' : 'text-red-700 dark:text-red-400 font-medium'}>
                        Resultado: {importe(m.balance)}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-xs text-gray-500 dark:text-gray-400">Ganado</span>
                        <div className="flex-1"><Barra valor={m.ingresos} maximo={maxMes} color="bg-green-500" /></div>
                        <span className="w-28 text-right text-xs text-gray-700 dark:text-gray-300">{importe(m.ingresos)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-xs text-gray-500 dark:text-gray-400">Gastado</span>
                        <div className="flex-1"><Barra valor={m.gastos} maximo={maxMes} color="bg-red-500" /></div>
                        <span className="w-28 text-right text-xs text-gray-700 dark:text-gray-300">{importe(m.gastos)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Caja>
          )}

          {datos.porChofer.length > 0 && (
            <Caja titulo="Por quién se cargó">
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {datos.porChofer.map((c) => (
                  <div key={c.nombre} className="flex justify-between gap-3 py-2 text-sm">
                    <span className="text-gray-800 dark:text-gray-200">{c.nombre} ({c.cantidad} {c.cantidad === 1 ? 'viaje' : 'viajes'})</span>
                    <span className="font-medium text-gray-900 dark:text-white">{importe(c.total)}</span>
                  </div>
                ))}
              </div>
            </Caja>
          )}
          </div>
          )}
        </>
      )}
    </div>
  );
};

export default Reportes;
