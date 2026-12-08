import { useEffect, useState } from 'react';
import { Car, Users, Phone, Mail, MapPin, MessageCircle, Edit2, ChevronRight, CreditCard, Repeat, IdCard, Calendar } from 'lucide-react';
import Modal from './Modal';
import { autosService, clientesService } from '../services/apiServices';
import { formatCurrency, formatDate } from '../utils/format';

// Detalle completo de un auto o de un cliente, en un modal. Se abre al tocar el auto o el cliente en las listas.
// Muestran enseguida lo que ya trae la lista y, en segundo plano, piden el dato completo y al dia.

const etiquetaEstado = (estado) => (estado === 'pagado' ? 'Vendido' : (estado || '').charAt(0).toUpperCase() + (estado || '').slice(1));
const claseEstado = (estado) => ({
  disponible: 'badge badge-success',
  vendido: 'badge badge-info',
  pagado: 'badge badge-info',
  reservado: 'badge badge-warning',
  financiado: 'badge badge-warning'
}[estado] || 'badge badge-gray');

const Seccion = ({ titulo, icono: Icono, children }) => (
  <section className="rounded-xl border border-gray-200 dark:border-gray-700 p-4">
    <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white mb-3">
      {Icono && <Icono className="w-4 h-4 text-primary-600 dark:text-primary-400" />} {titulo}
    </h3>
    {children}
  </section>
);

const Dato = ({ etiqueta, children }) => (
  <div className="min-w-0">
    <div className="text-xs text-gray-500 dark:text-gray-400">{etiqueta}</div>
    <div className="text-sm font-medium text-gray-900 dark:text-white break-words">
      {children === null || children === undefined || children === '' ? <span className="text-gray-400 dark:text-gray-500 italic font-normal">No especificado</span> : children}
    </div>
  </div>
);

const fecha = (valor) => (valor ? formatDate(valor) : null);

// Cuotas pagas, vencidas y lo que falta cobrar de un plan de pagos
export const resumirPlan = (pagos = [], ahora = new Date()) => {
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  const r = { cuotas: pagos.length, pagadas: 0, vencidas: 0, total: 0, cobrado: 0, pendiente: 0 };
  pagos.forEach((p) => {
    const monto = Number(p.monto) || 0;
    r.total += monto;
    if (p.estado === 'pagado') {
      r.pagadas += 1;
      r.cobrado += Number(p.montoPagado ?? p.monto) || 0;
    } else {
      r.pendiente += monto;
      if (p.estado === 'vencido' || new Date(p.fechaVencimiento) < hoy) r.vencidas += 1;
    }
  });
  return r;
};

const estadoDeCuota = (p, ahora = new Date()) => {
  if (p.estado === 'pagado') return { texto: 'Pagada', clase: 'badge badge-success' };
  const hoy = new Date(ahora); hoy.setHours(0, 0, 0, 0);
  if (p.estado === 'vencido' || new Date(p.fechaVencimiento) < hoy) return { texto: 'Vencida', clase: 'badge badge-danger' };
  return { texto: 'Pendiente', clase: 'badge badge-gray' };
};

const PlanDePagos = ({ pagos }) => {
  const r = resumirPlan(pagos);
  const avance = r.cuotas ? Math.round((r.pagadas / r.cuotas) * 100) : 0;
  const ordenadas = [...pagos].sort((a, b) => a.numeroCuota - b.numeroCuota);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Dato etiqueta="Cuotas pagas">{`${r.pagadas} de ${r.cuotas}`}</Dato>
        <Dato etiqueta="Cobrado">{formatCurrency(r.cobrado)}</Dato>
        <Dato etiqueta="Falta cobrar">{formatCurrency(r.pendiente)}</Dato>
        <Dato etiqueta="Cuotas vencidas">{r.vencidas ? <span className="text-red-600 dark:text-red-400">{r.vencidas}</span> : '0'}</Dato>
      </div>
      <div className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Avance del plan de pagos">
        <div className="h-full bg-primary-600" style={{ width: `${avance}%` }} />
      </div>
      <div className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
        {ordenadas.map((p) => {
          const e = estadoDeCuota(p);
          return (
            <div key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <span className="w-8 text-gray-500 dark:text-gray-400">#{p.numeroCuota}</span>
              <span className="flex-1 min-w-0 text-gray-700 dark:text-gray-300">
                Vence {formatDate(p.fechaVencimiento)}
                {p.estado === 'pagado' && p.fechaPago ? <span className="text-xs text-gray-500 dark:text-gray-400"> · pagó {formatDate(p.fechaPago)}</span> : null}
              </span>
              <span className="font-medium text-gray-900 dark:text-white whitespace-nowrap">{formatCurrency(p.monto)}</span>
              <span className={`${e.clase} text-[11px] px-2 py-0.5 whitespace-nowrap`}>{e.texto}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const descripcionPermuta = (p) => {
  if (p.tipo === 'auto') return [p.autoMarca, p.autoModelo, p.autoAnio, p.autoMatricula].filter(Boolean).join(' ');
  if (p.tipo === 'moto') return ['Moto', p.motoMarca, p.motoModelo, p.motoAnio].filter(Boolean).join(' ');
  return '';
};

const Permutas = ({ permutas }) => (
  <div className="divide-y divide-gray-200 dark:divide-gray-700">
    {permutas.map((p) => (
      <div key={p.id} className="py-2 first:pt-0 last:pb-0 text-sm">
        <div className="flex justify-between gap-3">
          <span className="font-medium text-gray-900 dark:text-white">{descripcionPermuta(p) || p.descripcion || 'Permuta'}</span>
          <span className="font-semibold text-gray-900 dark:text-white whitespace-nowrap">{formatCurrency(p.valorEstimado)}</span>
        </div>
        <div className="text-xs text-gray-500 dark:text-gray-400">
          Recibida el {formatDate(p.fechaRecepcion)}
          {p.valorReal ? ` · valor real ${formatCurrency(p.valorReal)}` : ''}
          {p.notas ? ` · ${p.notas}` : ''}
        </div>
      </div>
    ))}
  </div>
);

const Botones = ({ onEditar, onClose, datos }) => (
  <div className="flex gap-3 pt-1">
    {onEditar && (
      <button onClick={() => onEditar(datos)} className="btn btn-primary flex-1 min-h-[44px] flex items-center justify-center gap-2">
        <Edit2 className="w-4 h-4" /> Editar
      </button>
    )}
    <button onClick={onClose} className="btn btn-secondary flex-1 min-h-[44px]">Cerrar</button>
  </div>
);

// ---------------------------------------------------------------- Auto
export const DetalleAuto = ({ auto = null, id = null, onClose, onEditar, onVerCliente }) => {
  const idActual = auto?.id ?? id;
  const [datos, setDatos] = useState(auto);
  const [error, setError] = useState('');

  useEffect(() => {
    setDatos(auto);
    setError('');
    if (!idActual) return undefined;
    let vigente = true;
    autosService.getById(idActual)
      .then((d) => { if (vigente) setDatos(d); })
      .catch((e) => { if (vigente && !auto) setError(e.message || 'No se pudo cargar el vehículo'); });
    return () => { vigente = false; };
  }, [idActual]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = datos;
  const titulo = d ? `${d.marca} ${d.modelo}` : 'Vehículo';
  return (
    <Modal isOpen={!!idActual} onClose={onClose} title={titulo} size="max-w-3xl">
      {error && <div className="text-red-600 dark:text-red-400 py-6 text-center">{error}</div>}
      {!d && !error && <div className="py-10 text-center text-gray-500 dark:text-gray-400">Cargando...</div>}
      {d && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={claseEstado(d.estado)}>{etiquetaEstado(d.estado)}</span>
            {d.matricula === '0km' && <span className="badge badge-success">0km</span>}
            <span className="ml-auto text-2xl font-bold text-gray-900 dark:text-white">{formatCurrency(d.precio)}</span>
          </div>

          <Seccion titulo="Datos del vehículo" icono={Car}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-3">
              <Dato etiqueta="Matrícula">{d.matricula === '0km' || !d.matricula ? '0 km' : d.matricula}</Dato>
              <Dato etiqueta="Año">{d.anio}</Dato>
              <Dato etiqueta="Color">{d.color}</Dato>
              <Dato etiqueta="Kilometraje">{d.kilometraje ? `${Number(d.kilometraje).toLocaleString('es-UY')} km` : null}</Dato>
              <Dato etiqueta="Procedencia">{d.departamento}</Dato>
              <Dato etiqueta="Documentación">{d.tipoDocumento}</Dato>
              <Dato etiqueta="Valor de la patente">{d.valorPatente ? formatCurrency(d.valorPatente) : null}</Dato>
              <Dato etiqueta="Escribana">{d.escribana}</Dato>
            </div>
          </Seccion>

          <Seccion titulo="Cliente" icono={Users}>
            {d.cliente ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 flex-1 min-w-0">
                  <Dato etiqueta="Nombre">{d.cliente.nombre}</Dato>
                  <Dato etiqueta="Cédula">{d.cliente.cedula}</Dato>
                  <Dato etiqueta="Teléfono">{d.cliente.telefono}</Dato>
                  <Dato etiqueta="Email">{d.cliente.email}</Dato>
                </div>
                {onVerCliente && (
                  <button onClick={() => onVerCliente(d.cliente.id)} className="btn btn-secondary min-h-[44px] flex items-center justify-center gap-1.5 whitespace-nowrap">
                    Ver cliente <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">Sin cliente asignado.</p>
            )}
          </Seccion>

          {d.pagos && d.pagos.length > 0 && (
            <Seccion titulo="Plan de pagos" icono={CreditCard}>
              <PlanDePagos pagos={d.pagos} />
            </Seccion>
          )}

          {d.permutas && d.permutas.length > 0 && (
            <Seccion titulo="Permutas recibidas" icono={Repeat}>
              <Permutas permutas={d.permutas} />
            </Seccion>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-gray-500 dark:text-gray-400">
            <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Registrado el {fecha(d.createdAt) || '-'}</div>
            <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> Última actualización: {fecha(d.updatedAt) || '-'}</div>
          </div>

          <Botones onEditar={onEditar} onClose={onClose} datos={d} />
        </div>
      )}
    </Modal>
  );
};

// ---------------------------------------------------------------- Cliente
const soloNumeroWhatsApp = (telefono) => {
  let t = String(telefono || '').replace(/\D/g, '');
  if (t.startsWith('598')) t = t.slice(3);
  if (t.startsWith('0')) t = t.slice(1);
  return t ? `598${t}` : '';
};

export const DetalleCliente = ({ cliente = null, id = null, onClose, onEditar, onVerAuto }) => {
  const idActual = cliente?.id ?? id;
  const [datos, setDatos] = useState(cliente);
  const [error, setError] = useState('');

  useEffect(() => {
    setDatos(cliente);
    setError('');
    if (!idActual) return undefined;
    let vigente = true;
    clientesService.getById(idActual)
      .then((d) => { if (vigente) setDatos(d); })
      .catch((e) => { if (vigente && !cliente) setError(e.message || 'No se pudo cargar el cliente'); });
    return () => { vigente = false; };
  }, [idActual]); // eslint-disable-line react-hooks/exhaustive-deps

  const d = datos;
  const autos = d?.autos || [];
  const todasLasCuotas = autos.flatMap((a) => a.pagos || []);
  const resumen = resumirPlan(todasLasCuotas);
  const whatsapp = soloNumeroWhatsApp(d?.telefono);
  return (
    <Modal isOpen={!!idActual} onClose={onClose} title={d ? d.nombre : 'Cliente'} size="max-w-3xl">
      {error && <div className="text-red-600 dark:text-red-400 py-6 text-center">{error}</div>}
      {!d && !error && <div className="py-10 text-center text-gray-500 dark:text-gray-400">Cargando...</div>}
      {d && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className={d.activo === false ? 'badge badge-gray' : 'badge badge-success'}>{d.activo === false ? 'Archivado' : 'Activo'}</span>
            <span className="text-sm text-gray-600 dark:text-gray-400 flex items-center gap-1.5"><IdCard className="w-4 h-4" /> CI {d.cedula}</span>
          </div>

          <Seccion titulo="Datos personales" icono={Users}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
              <Dato etiqueta="Teléfono">
                {d.telefono ? (
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <a href={`tel:${d.telefono}`} className="inline-flex items-center gap-1.5 text-primary-700 dark:text-primary-400 min-h-[44px] sm:min-h-0"><Phone className="w-4 h-4" /> {d.telefono}</a>
                    {whatsapp && <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-green-700 dark:text-green-400 min-h-[44px] sm:min-h-0"><MessageCircle className="w-4 h-4" /> WhatsApp</a>}
                  </span>
                ) : null}
              </Dato>
              <Dato etiqueta="Email">
                {d.email ? <a href={`mailto:${d.email}`} className="inline-flex items-center gap-1.5 text-primary-700 dark:text-primary-400 break-all"><Mail className="w-4 h-4 flex-shrink-0" /> {d.email}</a> : null}
              </Dato>
              <Dato etiqueta="Dirección">{d.direccion ? <span className="inline-flex items-start gap-1.5"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" /> {d.direccion}</span> : null}</Dato>
              <Dato etiqueta="Entra a la app con">{d.usuario?.email}</Dato>
            </div>
          </Seccion>

          {autos.length > 0 && resumen.cuotas > 0 && (
            <Seccion titulo="Resumen de pagos" icono={CreditCard}>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Dato etiqueta="Cuotas pagas">{`${resumen.pagadas} de ${resumen.cuotas}`}</Dato>
                <Dato etiqueta="Cobrado">{formatCurrency(resumen.cobrado)}</Dato>
                <Dato etiqueta="Falta cobrar">{formatCurrency(resumen.pendiente)}</Dato>
                <Dato etiqueta="Cuotas vencidas">{resumen.vencidas ? <span className="text-red-600 dark:text-red-400">{resumen.vencidas}</span> : '0'}</Dato>
              </div>
            </Seccion>
          )}

          <Seccion titulo={`Vehículos (${autos.length})`} icono={Car}>
            {autos.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">Todavía no tiene vehículos asociados.</p>
            ) : (
              <div className="divide-y divide-gray-200 dark:divide-gray-700 -my-1">
                {autos.map((a) => {
                  const r = resumirPlan(a.pagos || []);
                  const fila = (
                    <>
                      <div className="flex-1 min-w-0 text-left">
                        <div className="font-medium text-gray-900 dark:text-white truncate">{a.marca} {a.modelo} {a.anio}</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {a.matricula === '0km' ? '0 km' : a.matricula}
                          {r.cuotas ? ` · ${r.pagadas} de ${r.cuotas} cuotas pagas` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-semibold text-gray-900 dark:text-white whitespace-nowrap">{formatCurrency(a.precio)}</div>
                        <span className={`${claseEstado(a.estado)} text-[11px] px-2 py-0.5`}>{etiquetaEstado(a.estado)}</span>
                      </div>
                      {onVerAuto && <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />}
                    </>
                  );
                  return onVerAuto ? (
                    <button key={a.id} onClick={() => onVerAuto(a.id)} className="w-full flex items-center gap-3 py-3 min-h-[44px] hover:bg-gray-50 dark:hover:bg-gray-700/40 rounded-lg px-1 -mx-1">{fila}</button>
                  ) : (
                    <div key={a.id} className="flex items-center gap-3 py-3">{fila}</div>
                  );
                })}
              </div>
            )}
          </Seccion>

          {d.permutas && d.permutas.length > 0 && (
            <Seccion titulo="Permutas entregadas" icono={Repeat}>
              <Permutas permutas={d.permutas} />
            </Seccion>
          )}

          <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400"><Calendar className="w-3.5 h-3.5" /> Cliente desde el {fecha(d.createdAt) || '-'}</div>

          <Botones onEditar={onEditar} onClose={onClose} datos={d} />
        </div>
      )}
    </Modal>
  );
};
