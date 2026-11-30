// Informes PDF de gestión (clientes, pagos y resumen general) pensados para leerse de un vistazo.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency } from './format';
import { addPDFFooter, getPDFFileName } from './pdfHelper';

export const C = {
  blue900: [30, 58, 138],
  blue700: [29, 78, 216],
  blue200: [191, 219, 254],
  blue50: [239, 246, 255],
  ink: [15, 23, 42],
  g700: [51, 65, 85],
  g600: [71, 85, 105],
  g500: [100, 116, 139],
  g400: [148, 163, 184],
  g200: [226, 232, 240],
  g100: [238, 242, 247],
  g50: [248, 250, 252],
  white: [255, 255, 255],
  green: [22, 163, 74],
  greenDark: [22, 101, 52],
  greenBg: [220, 252, 231],
  amber: [217, 119, 6],
  amberDark: [146, 64, 14],
  amberBg: [254, 243, 199],
  red: [220, 38, 38],
  redDark: [153, 27, 27],
  redBg: [254, 226, 226]
};

export const TONES = {
  green: { main: C.green, dark: C.greenDark, bg: C.greenBg },
  amber: { main: C.amber, dark: C.amberDark, bg: C.amberBg },
  red: { main: C.red, dark: C.redDark, bg: C.redBg },
  blue: { main: C.blue700, dark: C.blue900, bg: C.blue50 },
  gray: { main: C.g500, dark: C.g600, bg: C.g100 }
};

export const PAGE_W = 210;
export const MARGIN = 15;
export const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM_LIMIT = 275;

// ---------- utilidades de datos ----------

export const textOrDash = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') return '-';
  return String(value).trim();
};

export const formatReportDate = (value) => {
  if (!value) return '-';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('es-UY', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const formatGenerated = (date = new Date()) =>
  `${formatReportDate(date)} ${date.toLocaleTimeString('es-UY', { hour: '2-digit', minute: '2-digit', hour12: false })}`;

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const getPagoEstado = (pago, hoy = new Date()) => {
  if (pago.estado === 'pagado') return 'Pagado';
  const vencimiento = pago.fechaVencimiento ? new Date(pago.fechaVencimiento) : null;
  return vencimiento && vencimiento < hoy ? 'Vencido' : 'Pendiente';
};

export const getPagoMonto = (pago) => {
  const value = pago.estado === 'pagado' && pago.montoPagado !== null && pago.montoPagado !== undefined
    ? pago.montoPagado
    : pago.monto;
  return parseFloat(value) || 0;
};

const diasDeAtraso = (pago, hoy = new Date()) => {
  const venc = startOfDay(pago.fechaVencimiento);
  return Math.max(0, Math.floor((startOfDay(hoy) - venc) / 86400000));
};

const sum = (list, fn) => list.reduce((acc, item) => acc + fn(item), 0);
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

const clienteDePago = (pago) => pago.auto?.cliente || null;
const nombreCliente = (cliente) => (cliente?.nombre && String(cliente.nombre).trim()) || 'Cliente no registrado';
export const recortar = (doc, texto, maxW) => {
  if (doc.getTextWidth(texto) <= maxW) return texto;
  let t = texto;
  while (t.length > 1 && doc.getTextWidth(`${t}…`) > maxW) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
};
const nombreVehiculo = (auto) => (auto ? textOrDash(`${auto.marca || ''} ${auto.modelo || ''}`.trim()) : 'Vehículo no registrado');

const resumirPagos = (pagos, hoy = new Date()) => {
  const pagados = pagos.filter((p) => getPagoEstado(p, hoy) === 'Pagado');
  const pendientes = pagos.filter((p) => getPagoEstado(p, hoy) === 'Pendiente');
  const vencidos = pagos.filter((p) => getPagoEstado(p, hoy) === 'Vencido');
  return {
    pagados, pendientes, vencidos,
    montoPagado: sum(pagados, getPagoMonto),
    montoPendiente: sum(pendientes, getPagoMonto),
    montoVencido: sum(vencidos, getPagoMonto)
  };
};

const pct = (parte, total) => (total > 0 ? (parte / total) * 100 : 0);
export const fmtPct = (n) => `${n.toFixed(n % 1 === 0 || n >= 10 ? 0 : 1).replace('.', ',')}%`;

// ---------- piezas de dibujo ----------

export const setFill = (doc, color) => doc.setFillColor(...color);
export const setText = (doc, color) => doc.setTextColor(...color);

export const spaced = (doc, space, fn) => {
  doc.setCharSpace(space);
  fn();
  doc.setCharSpace(0);
};

// Texto en mayúsculas con espaciado entre letras; calcula el ancho real para alinear a la derecha
// y reduce el tamaño de letra si no entra en maxW.
export const drawSpaced = (doc, texto, x, y, { space = 0.4, align = 'left', maxW = null, size = 7 } = {}) => {
  let fontSize = size;
  doc.setFontSize(fontSize);
  const measure = () => doc.getTextWidth(texto) + space * (texto.length - 1);
  while (maxW && measure() > maxW && fontSize > 5) {
    fontSize -= 0.25;
    doc.setFontSize(fontSize);
  }
  const startX = align === 'right' ? x - measure() : x;
  spaced(doc, space, () => doc.text(texto, startX, y));
};

const drawReportHeader = (doc, { titulo, subtitulo, etiqueta }) => {
  setFill(doc, C.blue900);
  doc.rect(0, 0, PAGE_W, 36, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(27);
  setText(doc, C.white);
  doc.text('RV', MARGIN, 21);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  setText(doc, C.blue200);
  spaced(doc, 2.2, () => doc.text('AUTOMÓVILES', MARGIN, 27.5));

  doc.setFont('helvetica', 'normal');
  drawSpaced(doc, String(etiqueta).toUpperCase(), PAGE_W - MARGIN, 13, { space: 1.4, align: 'right', size: 7.5 });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  setText(doc, C.white);
  doc.text(titulo, PAGE_W - MARGIN, 23, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setText(doc, C.blue200);
  doc.text(`Generado el ${formatGenerated()}`, PAGE_W - MARGIN, 30, { align: 'right' });

  let y = 44;
  if (subtitulo) {
    doc.setFontSize(9.5);
    setText(doc, C.g600);
    const lines = doc.splitTextToSize(subtitulo, CONTENT_W);
    doc.text(lines, MARGIN, y);
    y += lines.length * 4.6;
  }
  return y + 3;
};

const drawRunningHeader = (doc, titulo) => {
  setFill(doc, C.blue900);
  doc.rect(0, 0, PAGE_W, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setText(doc, C.blue900);
  spaced(doc, 0.4, () => doc.text(`RV AUTOMÓVILES  ·  ${titulo.toUpperCase()}`, MARGIN, 10));
  doc.setDrawColor(...C.g200);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, 13, PAGE_W - MARGIN, 13);
};

const newPage = (doc, titulo) => {
  doc.addPage();
  drawRunningHeader(doc, titulo);
  return 20;
};

const ensureSpace = (doc, y, needed, titulo) => (y + needed > BOTTOM_LIMIT ? newPage(doc, titulo) : y);

export const drawSectionTitle = (doc, y, titulo, detalle) => {
  y += 4;
  doc.setFont('helvetica', 'bold');
  setText(doc, C.blue900);
  drawSpaced(doc, titulo.toUpperCase(), MARGIN, y, { space: 0.7, size: 8.5 });
  if (detalle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    setText(doc, C.g500);
    doc.text(detalle, PAGE_W - MARGIN, y, { align: 'right' });
  }
  return y + 4;
};

const drawKpis = (doc, y, cards) => {
  const gap = 4;
  const w = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
  const h = 25;
  cards.forEach((card, i) => {
    const x = MARGIN + i * (w + gap);
    const tone = TONES[card.tone || 'blue'];
    setFill(doc, card.fill ? tone.bg : C.white);
    doc.setDrawColor(...(card.fill ? tone.main : C.g200));
    doc.setLineWidth(card.fill ? 0.5 : 0.3);
    doc.roundedRect(x, y, w, h, 2.2, 2.2, 'FD');
    setFill(doc, tone.main);
    doc.roundedRect(x, y + 3, 1.6, h - 6, 0.8, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    setText(doc, C.g500);
    drawSpaced(doc, card.label.toUpperCase(), x + 5.5, y + 6.5, { space: 0.3, maxW: w - 9, size: 6.8 });

    let size = 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    while (doc.getTextWidth(card.value) > w - 9 && size > 9) {
      size -= 0.5;
      doc.setFontSize(size);
    }
    setText(doc, card.tone && card.tone !== 'blue' ? tone.dark : C.ink);
    doc.text(card.value, x + 5.5, y + 15);

    if (card.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      setText(doc, C.g600);
      doc.text(doc.splitTextToSize(card.sub, w - 9)[0], x + 5.5, y + 20.5);
    }
  });
  return y + h + 7;
};

const drawStackedBar = (doc, y, segmentos) => {
  const total = sum(segmentos, (s) => s.value);
  const barH = 6.5;
  setFill(doc, C.g200);
  doc.roundedRect(MARGIN, y, CONTENT_W, barH, 1.6, 1.6, 'F');
  if (total > 0) {
    let x = MARGIN;
    segmentos.forEach((s) => {
      const w = (s.value / total) * CONTENT_W;
      if (w <= 0) return;
      setFill(doc, TONES[s.tone].main);
      doc.rect(x, y, w, barH, 'F');
      if (w > 12) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        setText(doc, C.white);
        doc.text(fmtPct(pct(s.value, total)), x + w / 2, y + 4.4, { align: 'center' });
      }
      x += w;
    });
  }
  y += barH + 5;
  const colW = CONTENT_W / segmentos.length;
  segmentos.forEach((s, i) => {
    const x = MARGIN + i * colW;
    setFill(doc, TONES[s.tone].main);
    doc.roundedRect(x, y - 2.6, 3, 3, 0.7, 0.7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setText(doc, C.ink);
    doc.text(s.label, x + 5, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(doc, C.g600);
    doc.text(`${formatCurrency(s.value)}  ·  ${s.detalle}`, x + 5, y + 4);
  });
  return y + 11;
};

const drawBarList = (doc, y, items) => {
  const labelW = 40;
  const valueW = 22;
  const barW = CONTENT_W - labelW - valueW;
  const max = Math.max(...items.map((i) => i.value), 1);
  items.forEach((item) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setText(doc, C.g700);
    doc.text(item.label, MARGIN, y + 3.6);
    setFill(doc, C.g100);
    doc.roundedRect(MARGIN + labelW, y, barW, 5, 1.2, 1.2, 'F');
    if (item.value > 0) {
      setFill(doc, TONES[item.tone].main);
      doc.roundedRect(MARGIN + labelW, y, Math.max(2.4, (item.value / max) * barW), 5, 1.2, 1.2, 'F');
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    setText(doc, C.ink);
    doc.text(String(item.value), PAGE_W - MARGIN, y + 3.8, { align: 'right' });
    y += 7;
  });
  return y + 2;
};

export const drawPill = (doc, cell, texto, tone, align = 'center') => {
  const t = TONES[tone];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  const w = doc.getTextWidth(texto) + 6;
  const h = 4.8;
  const x = align === 'center' ? cell.x + (cell.width - w) / 2 : cell.x + 2.5;
  const y = cell.y + (cell.height - h) / 2;
  setFill(doc, t.bg);
  doc.roundedRect(x, y, w, h, 2.4, 2.4, 'F');
  setText(doc, t.dark);
  doc.text(texto, x + w / 2, y + 3.4, { align: 'center' });
};

const tableBase = (doc, titulo) => ({
  theme: 'plain',
  styles: {
    font: 'helvetica',
    fontSize: 8.3,
    textColor: C.g700,
    cellPadding: { top: 2.3, bottom: 2.3, left: 3, right: 3 },
    lineColor: C.g200,
    lineWidth: { bottom: 0.2 },
    valign: 'middle',
    overflow: 'linebreak'
  },
  headStyles: {
    fillColor: C.g100,
    textColor: C.g600,
    fontSize: 7,
    fontStyle: 'bold',
    lineWidth: 0,
    cellPadding: { top: 2.8, bottom: 2.8, left: 3, right: 3 }
  },
  alternateRowStyles: { fillColor: C.g50 },
  margin: { top: 20, bottom: 20, left: MARGIN, right: MARGIN },
  showHead: 'everyPage',
  rowPageBreak: 'avoid',
  didDrawPage: () => {
    if (doc.internal.getCurrentPageInfo().pageNumber > 1) drawRunningHeader(doc, titulo);
  }
});

export const tabla = (doc, titulo, opts) => {
  const parse = opts.didParseCell;
  autoTable(doc, {
    ...tableBase(doc, titulo),
    ...opts,
    didParseCell: (data) => {
      if (data.section === 'head') {
        const alineacion = opts.columnStyles?.[data.column.index]?.halign;
        if (alineacion) data.cell.styles.halign = alineacion;
      }
      if (parse) parse(data);
    }
  });
};

export const drawCalloutBox = (doc, y, titulo, texto, tone) => {
  const t = TONES[tone];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  const lines = doc.splitTextToSize(texto, CONTENT_W - 12);
  const h = 11 + lines.length * 4.2;
  setFill(doc, t.bg);
  doc.setDrawColor(...t.main);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y, CONTENT_W, h, 2, 2, 'FD');
  setFill(doc, t.main);
  doc.roundedRect(MARGIN, y, 1.8, h, 0.9, 0.9, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  setText(doc, t.dark);
  doc.text(titulo, MARGIN + 6, y + 6.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  doc.text(lines, MARGIN + 6, y + 11);
  return y + h + 6;
};

const nuevoDoc = () => new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

// ---------- informe 1: base de clientes ----------

export const crearPdfClientes = async ({ clientes, pagos = [] }) => {
  const hoy = new Date();
  const titulo = 'Base de clientes';
  const doc = nuevoDoc();

  const vencidasPorCliente = {};
  pagos.forEach((p) => {
    const cliente = clienteDePago(p) || { id: p.auto?.clienteId };
    if (cliente?.id && getPagoEstado(p, hoy) === 'Vencido') {
      vencidasPorCliente[cliente.id] = (vencidasPorCliente[cliente.id] || 0) + 1;
    }
  });

  const filas = [...clientes]
    .sort((a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base', numeric: true }))
    .map((c) => {
      const autos = c.autos || [];
      const enPlan = autos.filter((a) => a.estado === 'financiado').length;
      const vencidas = vencidasPorCliente[c.id] || 0;
      let situacion = { texto: 'Sin plan', tone: 'gray' };
      if (vencidas > 0) situacion = { texto: `Vencido (${vencidas})`, tone: 'red' };
      else if (enPlan > 0) situacion = { texto: 'Al día', tone: 'green' };
      return { cliente: c, autos: autos.length, enPlan, vencidas, situacion };
    });

  const conPlan = filas.filter((f) => f.enPlan > 0).length;
  const conDeuda = filas.filter((f) => f.vencidas > 0).length;
  const sinVehiculo = filas.filter((f) => f.autos === 0).length;

  let y = drawReportHeader(doc, {
    titulo,
    etiqueta: 'Directorio',
    subtitulo: `${plural(clientes.length, 'cliente registrado', 'clientes registrados')}, ordenados alfabéticamente. "Autos" indica los vehículos asignados a cada cliente.`
  });

  y = drawKpis(doc, y, [
    { label: 'Clientes', value: String(clientes.length), sub: 'registrados en el sistema', tone: 'blue' },
    { label: 'Con plan de cuotas', value: String(conPlan), sub: `${fmtPct(pct(conPlan, clientes.length))} del total`, tone: 'green' },
    { label: 'Con cuotas vencidas', value: String(conDeuda), sub: conDeuda === 0 ? 'ninguno en mora' : 'requieren seguimiento', tone: conDeuda > 0 ? 'red' : 'gray', fill: conDeuda > 0 },
    { label: 'Sin vehículo asignado', value: String(sinVehiculo), sub: 'sin autos a su nombre', tone: 'gray' }
  ]);

  y = drawSectionTitle(doc, y, 'Listado de clientes', 'Situación según sus cuotas actuales');

  tabla(doc, titulo, {
    startY: y,
    head: [['CLIENTE', 'TELÉFONO', 'CORREO', 'DIRECCIÓN', 'AUTOS', 'SITUACIÓN']],
    body: filas.map((f) => [f.cliente.nombre, f.cliente.telefono, f.cliente.email, f.cliente.direccion, f.autos, '']),
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 23 },
      2: { cellWidth: 40 },
      3: { cellWidth: 30 },
      4: { cellWidth: 15, halign: 'center' },
      5: { cellWidth: 28, halign: 'center' }
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const fila = filas[data.row.index];
      if (data.column.index === 0) {
        const lines = doc.splitTextToSize(textOrDash(fila.cliente.nombre), 38);
        data.cell.text = [...lines.map(() => ''), ''];
      } else if (data.column.index === 5) {
        data.cell.text = [''];
      } else if (data.column.index === 4) {
        data.cell.text = [String(fila.autos)];
        data.cell.styles.fontStyle = 'bold';
      } else {
        data.cell.text = [textOrDash(data.cell.raw)];
        if (data.column.index === 2 || data.column.index === 3) data.cell.styles.fontSize = 7.6;
      }
    },
    didDrawCell: (data) => {
      if (data.section !== 'body') return;
      const fila = filas[data.row.index];
      if (data.column.index === 0) {
        const lines = doc.splitTextToSize(textOrDash(fila.cliente.nombre), 38);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.6);
        setText(doc, C.ink);
        doc.text(lines, data.cell.x + 3, data.cell.y + 5.2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.4);
        setText(doc, C.g500);
        doc.text(`CI ${textOrDash(fila.cliente.cedula)}`, data.cell.x + 3, data.cell.y + 5.2 + lines.length * 3.9);
      } else if (data.column.index === 5) {
        drawPill(doc, data.cell, fila.situacion.texto, fila.situacion.tone);
      }
    }
  });

  await addPDFFooter(doc, { label: titulo });
  return { doc, fileName: getPDFFileName('Clientes', 'Base') };
};

// ---------- informe 2: historial de pagos ----------

export const crearPdfPagos = async ({ pagos, desde, hasta }) => {
  const hoy = new Date();
  const titulo = 'Historial de pagos';
  const doc = nuevoDoc();
  const periodo = `${formatReportDate(desde)} al ${formatReportDate(hasta)}`;
  const r = resumirPagos(pagos, hoy);
  const total = r.montoPagado + r.montoPendiente + r.montoVencido;

  const porCliente = new Map();
  pagos.forEach((p) => {
    const c = clienteDePago(p);
    const key = c?.id ?? 'sin-cliente';
    if (!porCliente.has(key)) porCliente.set(key, { cliente: c, pagos: [] });
    porCliente.get(key).pagos.push(p);
  });
  const clientesData = [...porCliente.values()].map((g) => ({ ...g, r: resumirPagos(g.pagos, hoy) }));
  const clientesVencidos = clientesData
    .filter((g) => g.r.vencidos.length > 0)
    .sort((a, b) => b.r.montoVencido - a.r.montoVencido);

  let y = drawReportHeader(doc, {
    titulo,
    etiqueta: 'Cuotas',
    subtitulo: `Cuotas con vencimiento del ${periodo}: ${plural(pagos.length, 'cuota', 'cuotas')} de ${plural(clientesData.length, 'cliente', 'clientes')}.`
  });

  y = drawKpis(doc, y, [
    { label: 'Cobrado', value: formatCurrency(r.montoPagado), sub: plural(r.pagados.length, 'cuota pagada', 'cuotas pagadas'), tone: 'green' },
    { label: 'Por vencer', value: formatCurrency(r.montoPendiente), sub: plural(r.pendientes.length, 'cuota pendiente', 'cuotas pendientes'), tone: 'amber' },
    { label: 'Vencido', value: formatCurrency(r.montoVencido), sub: plural(r.vencidos.length, 'cuota vencida', 'cuotas vencidas'), tone: r.vencidos.length ? 'red' : 'gray', fill: r.vencidos.length > 0 },
    { label: 'Total del período', value: formatCurrency(total), sub: plural(pagos.length, 'cuota', 'cuotas'), tone: 'blue' }
  ]);

  y = drawSectionTitle(doc, y, 'Estado del período', `${fmtPct(pct(r.montoPagado, total))} cobrado del total`);
  y = drawStackedBar(doc, y + 1, [
    { label: 'Cobrado', value: r.montoPagado, tone: 'green', detalle: plural(r.pagados.length, 'cuota', 'cuotas') },
    { label: 'Por vencer', value: r.montoPendiente, tone: 'amber', detalle: plural(r.pendientes.length, 'cuota', 'cuotas') },
    { label: 'Vencido', value: r.montoVencido, tone: 'red', detalle: plural(r.vencidos.length, 'cuota', 'cuotas') }
  ]);

  if (clientesVencidos.length > 0) {
    y = ensureSpace(doc, y, 40, titulo);
    y = drawSectionTitle(doc, y, 'Atención: clientes con cuotas vencidas', 'De mayor a menor deuda');
    tabla(doc, titulo, {
      startY: y + 1,
      head: [['CLIENTE', 'TELÉFONO', 'CUOTAS', 'MONTO VENCIDO', 'ATRASO MÁXIMO']],
      body: clientesVencidos.map((g) => [
        nombreCliente(g.cliente),
        textOrDash(g.cliente?.telefono),
        String(g.r.vencidos.length),
        formatCurrency(g.r.montoVencido),
        `${Math.max(...g.r.vencidos.map((p) => diasDeAtraso(p, hoy)))} días`
      ]),
      columnStyles: {
        0: { cellWidth: 62, fontStyle: 'bold', textColor: C.ink },
        1: { cellWidth: 32 },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 36, halign: 'right', fontStyle: 'bold', textColor: C.redDark },
        4: { cellWidth: 32, halign: 'right' }
      }
    });
    y = doc.lastAutoTable.finalY + 9;
  }

  y = ensureSpace(doc, y, 50, titulo);
  y = drawSectionTitle(doc, y, 'Detalle por cliente', 'Primero quienes tienen deuda vencida');

  const ordenados = [...clientesData].sort((a, b) =>
    b.r.montoVencido - a.r.montoVencido ||
    String(a.cliente?.nombre || '').localeCompare(String(b.cliente?.nombre || ''), 'es', { sensitivity: 'base', numeric: true })
  );

  ordenados.forEach((g) => {
    y = ensureSpace(doc, y + 1, 44, titulo);
    const bandH = 12;
    setFill(doc, C.g50);
    doc.setDrawColor(...C.g200);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN, y, CONTENT_W, bandH, 2, 2, 'FD');
    setFill(doc, g.r.vencidos.length ? C.red : C.blue900);
    doc.roundedRect(MARGIN, y, 1.8, bandH, 0.9, 0.9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    setText(doc, C.ink);
    doc.text(recortar(doc, nombreCliente(g.cliente), 76), MARGIN + 6, y + 5.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setText(doc, C.g500);
    const contacto = [g.cliente?.cedula ? `CI ${g.cliente.cedula}` : null, g.cliente?.telefono ? `Tel. ${g.cliente.telefono}` : null].filter(Boolean).join('   ·   ');
    doc.text(contacto || ' ', MARGIN + 6, y + 9.3);

    const chips = [
      g.r.montoVencido > 0 ? { t: `Vencido ${formatCurrency(g.r.montoVencido)}`, c: C.redDark } : null,
      g.r.montoPendiente > 0 ? { t: `Por vencer ${formatCurrency(g.r.montoPendiente)}`, c: C.amberDark } : null,
      g.r.montoPagado > 0 ? { t: `Pagado ${formatCurrency(g.r.montoPagado)}`, c: C.greenDark } : null
    ].filter(Boolean);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    let cx = PAGE_W - MARGIN - 4;
    [...chips].reverse().forEach((chip) => {
      setText(doc, chip.c);
      doc.text(chip.t, cx, y + 7.3, { align: 'right' });
      cx -= doc.getTextWidth(chip.t) + 6;
    });
    y += bandH + 5;

    const porAuto = new Map();
    g.pagos.forEach((p) => {
      const key = p.auto?.id ?? p.autoId ?? 'sin-auto';
      if (!porAuto.has(key)) porAuto.set(key, { auto: p.auto, pagos: [] });
      porAuto.get(key).pagos.push(p);
    });

    porAuto.forEach(({ auto, pagos: lista }) => {
      y = ensureSpace(doc, y, 30, titulo);
      const rr = resumirPagos(lista, hoy);
      setFill(doc, C.blue700);
      doc.circle(MARGIN + 2.2, y - 1.2, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.6);
      setText(doc, C.blue900);
      const etiquetaAuto = auto
        ? `${nombreVehiculo(auto)}  ·  ${auto.matricula && auto.matricula !== '0km' ? auto.matricula : '0 km'}`
        : 'Vehículo no registrado';
      doc.text(recortar(doc, etiquetaAuto, 120), MARGIN + 6, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      setText(doc, C.g600);
      doc.text(`${rr.pagados.length} de ${lista.length} ${lista.length === 1 ? 'cuota pagada' : 'cuotas pagadas'}`, PAGE_W - MARGIN, y, { align: 'right' });

      const ordenadas = [...lista].sort((a, b) => (a.numeroCuota || 0) - (b.numeroCuota || 0));
      tabla(doc, titulo, {
        startY: y + 2.5,
        head: [['CUOTA', 'VENCIMIENTO', 'ESTADO', 'MONTO', 'FECHA DE PAGO']],
        body: ordenadas.map((p) => [
          p.numeroCuota ? `N.º ${p.numeroCuota}` : '-',
          formatReportDate(p.fechaVencimiento),
          '',
          formatCurrency(getPagoMonto(p)),
          formatReportDate(p.fechaPago)
        ]),
        columnStyles: {
          0: { cellWidth: 24, fontStyle: 'bold', textColor: C.ink },
          1: { cellWidth: 36 },
          2: { cellWidth: 46, halign: 'center' },
          3: { cellWidth: 36, halign: 'right', fontStyle: 'bold', textColor: C.ink },
          4: { cellWidth: 38, halign: 'center' }
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 2) data.cell.text = [''];
        },
        didDrawCell: (data) => {
          if (data.section !== 'body' || data.column.index !== 2) return;
          const p = ordenadas[data.row.index];
          const estado = getPagoEstado(p, hoy);
          if (estado === 'Pagado') drawPill(doc, data.cell, 'Pagado', 'green');
          else if (estado === 'Vencido') drawPill(doc, data.cell, `Vencido · ${diasDeAtraso(p, hoy)} d`, 'red');
          else drawPill(doc, data.cell, 'Pendiente', 'amber');
        }
      });
      y = doc.lastAutoTable.finalY + 6;
    });
    y += 1;
  });

  await addPDFFooter(doc, { label: `${titulo} - ${periodo}` });
  return { doc, fileName: getPDFFileName('Pagos', 'Historial') };
};

// ---------- informe 3: resumen general ----------

export const crearPdfGeneral = async ({ autos, clientes, pagos }) => {
  const hoy = new Date();
  const titulo = 'Resumen general';
  const doc = nuevoDoc();
  const r = resumirPagos(pagos, hoy);
  const porCobrar = r.montoPendiente + r.montoVencido;

  const autosPor = (estado) => autos.filter((a) => a.estado === estado).length;
  const financiados = autosPor('financiado');
  const vendidos = autosPor('vendido') + autosPor('pagado');
  const clientesConPlan = clientes.filter((c) => (c.autos || []).some((a) => a.estado === 'financiado')).length;

  const mesActual = pagos.filter((p) => {
    const d = new Date(p.fechaVencimiento);
    return d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear();
  });
  const rm = resumirPagos(mesActual, hoy);
  const esperadoMes = rm.montoPagado + rm.montoPendiente + rm.montoVencido;
  const nombreMes = hoy.toLocaleDateString('es-UY', { month: 'long', year: 'numeric' });

  const limite = new Date(startOfDay(hoy).getTime() + 7 * 86400000 + 86399999);
  const proximos = pagos
    .filter((p) => p.estado !== 'pagado' && new Date(p.fechaVencimiento) >= startOfDay(hoy) && new Date(p.fechaVencimiento) <= limite)
    .sort((a, b) => new Date(a.fechaVencimiento) - new Date(b.fechaVencimiento));

  const deudaPorCliente = new Map();
  r.vencidos.forEach((p) => {
    const c = clienteDePago(p);
    const key = c?.id ?? 'sin-cliente';
    const prev = deudaPorCliente.get(key) || { nombre: nombreCliente(c), cuotas: 0, monto: 0 };
    prev.cuotas += 1;
    prev.monto += getPagoMonto(p);
    deudaPorCliente.set(key, prev);
  });
  const mayoresDeudas = [...deudaPorCliente.values()].sort((a, b) => b.monto - a.monto).slice(0, 8);

  let y = drawReportHeader(doc, {
    titulo,
    etiqueta: 'Negocio',
    subtitulo: `Situación del negocio al ${formatReportDate(hoy)}, calculada con los datos registrados en el sistema.`
  });

  y = drawKpis(doc, y, [
    { label: 'Vehículos', value: String(autos.length), sub: `${autosPor('disponible')} disponibles para la venta`, tone: 'blue' },
    { label: 'Clientes', value: String(clientes.length), sub: `${clientesConPlan} con plan de cuotas`, tone: 'blue' },
    { label: 'Cobrado', value: formatCurrency(r.montoPagado), sub: plural(r.pagados.length, 'cuota pagada', 'cuotas pagadas'), tone: 'green' },
    { label: 'Por cobrar', value: formatCurrency(porCobrar), sub: plural(r.pendientes.length + r.vencidos.length, 'cuota abierta', 'cuotas abiertas'), tone: 'amber' }
  ]);

  if (r.vencidos.length > 0) {
    y = drawCalloutBox(
      doc,
      y,
      `Atención: ${plural(r.vencidos.length, 'cuota vencida', 'cuotas vencidas')} por ${formatCurrency(r.montoVencido)}`,
      `Corresponden a ${plural(deudaPorCliente.size, 'cliente', 'clientes')}. El detalle está en la sección "Mayores deudas vencidas" de este informe.`,
      'red'
    );
  } else {
    y = drawCalloutBox(doc, y, 'Sin cuotas vencidas', 'Todas las cuotas registradas están al día.', 'green');
  }

  y = drawSectionTitle(doc, y, 'Cartera de cuotas', `${fmtPct(pct(r.montoPagado, r.montoPagado + porCobrar))} cobrado del total`);
  y = drawStackedBar(doc, y + 1, [
    { label: 'Cobrado', value: r.montoPagado, tone: 'green', detalle: plural(r.pagados.length, 'cuota', 'cuotas') },
    { label: 'Por vencer', value: r.montoPendiente, tone: 'amber', detalle: plural(r.pendientes.length, 'cuota', 'cuotas') },
    { label: 'Vencido', value: r.montoVencido, tone: 'red', detalle: plural(r.vencidos.length, 'cuota', 'cuotas') }
  ]);

  y = ensureSpace(doc, y, 44, titulo);
  y = drawSectionTitle(doc, y, 'Vehículos por estado', `${plural(autos.length, 'vehículo', 'vehículos')} en total`);
  y = drawBarList(doc, y + 2, [
    { label: 'Disponibles', value: autosPor('disponible'), tone: 'green' },
    { label: 'Reservados', value: autosPor('reservado'), tone: 'amber' },
    { label: 'En financiación', value: financiados, tone: 'blue' },
    { label: 'Vendidos', value: vendidos, tone: 'gray' }
  ]);

  y = ensureSpace(doc, y + 3, 34, titulo);
  y = drawSectionTitle(doc, y, `Cobros de ${nombreMes}`, `${fmtPct(pct(rm.montoPagado, esperadoMes))} cobrado`);
  if (mesActual.length === 0) {
    y = drawCalloutBox(doc, y + 1, 'Sin cuotas este mes', 'No hay cuotas con vencimiento en el mes en curso.', 'blue');
  } else {
    y = drawKpis(doc, y + 1, [
      { label: 'Esperado del mes', value: formatCurrency(esperadoMes), sub: plural(mesActual.length, 'cuota', 'cuotas'), tone: 'blue' },
      { label: 'Cobrado', value: formatCurrency(rm.montoPagado), sub: plural(rm.pagados.length, 'cuota', 'cuotas'), tone: 'green' },
      { label: 'Falta cobrar', value: formatCurrency(rm.montoPendiente + rm.montoVencido), sub: plural(rm.pendientes.length + rm.vencidos.length, 'cuota', 'cuotas'), tone: rm.vencidos.length ? 'red' : 'amber' }
    ]);
  }

  if (mayoresDeudas.length > 0) {
    y = ensureSpace(doc, y, 40, titulo);
    y = drawSectionTitle(doc, y, 'Mayores deudas vencidas', 'Clientes con más monto en mora');
    tabla(doc, titulo, {
      startY: y + 1,
      head: [['CLIENTE', 'CUOTAS VENCIDAS', 'MONTO VENCIDO']],
      body: mayoresDeudas.map((d) => [d.nombre, String(d.cuotas), formatCurrency(d.monto)]),
      columnStyles: {
        0: { cellWidth: 94, fontStyle: 'bold', textColor: C.ink },
        1: { cellWidth: 40, halign: 'center' },
        2: { cellWidth: 46, halign: 'right', fontStyle: 'bold', textColor: C.redDark }
      }
    });
    y = doc.lastAutoTable.finalY + 8;
  }

  y = ensureSpace(doc, y, 36, titulo);
  y = drawSectionTitle(doc, y, 'Próximos vencimientos', 'Próximos 7 días');
  if (proximos.length === 0) {
    y = drawCalloutBox(doc, y + 1, 'Sin vencimientos próximos', 'No hay cuotas por vencer en los próximos 7 días.', 'green');
  } else {
    tabla(doc, titulo, {
      startY: y + 1,
      head: [['VENCE', 'CLIENTE', 'VEHÍCULO', 'CUOTA', 'MONTO']],
      body: proximos.slice(0, 12).map((p) => [
        formatReportDate(p.fechaVencimiento),
        nombreCliente(clienteDePago(p)),
        nombreVehiculo(p.auto),
        p.numeroCuota ? `N.º ${p.numeroCuota}` : '-',
        formatCurrency(getPagoMonto(p))
      ]),
      columnStyles: {
        0: { cellWidth: 26, fontStyle: 'bold', textColor: C.ink },
        1: { cellWidth: 56, fontStyle: 'bold', textColor: C.ink },
        2: { cellWidth: 48 },
        3: { cellWidth: 18, halign: 'center' },
        4: { cellWidth: 32, halign: 'right', fontStyle: 'bold', textColor: C.ink }
      }
    });
    y = doc.lastAutoTable.finalY + 4;
    if (proximos.length > 12) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      setText(doc, C.g500);
      doc.text(`y ${proximos.length - 12} más`, PAGE_W - MARGIN, y + 2, { align: 'right' });
      y += 5;
    }
    y += 5;
  }

  await addPDFFooter(doc, { label: titulo });
  return { doc, fileName: getPDFFileName('ReporteGeneral', 'Sistema') };
};
