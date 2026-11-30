// Recibo de pago en PDF de una cuota. Se arma solo con los datos guardados del recibo (no consulta nada).
import { jsPDF } from 'jspdf';
import { formatCurrency } from './format';
import {
  C, TONES, PAGE_W, MARGIN, CONTENT_W,
  setFill, setText, spaced, drawSpaced, drawSectionTitle, drawCalloutBox, tabla, recortar
} from './reportPdfs';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const fechaLarga = (valor) => {
  if (!valor) return '-';
  const f = new Date(valor);
  return `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}`;
};

const fechaCorta = (valor) => {
  if (!valor) return '-';
  const f = new Date(valor);
  return `${f.getDate()} ${MESES[f.getMonth()].slice(0, 3)} ${f.getFullYear()}`;
};

const fechaMediana = (valor) => {
  if (!valor) return '-';
  const f = new Date(valor);
  return `${f.getDate()} ${MESES[f.getMonth()]} ${f.getFullYear()}`;
};

const porcentajeTexto = (n) => `${(Math.round(n * 10) / 10).toString().replace('.', ',')}%`;
const nombreModelo = (v) => [v.marca, v.modelo].filter(Boolean).join(' ') || '-';
const valor = (texto) => (texto === null || texto === undefined || String(texto).trim() === '' ? '-' : String(texto).trim());

const ETIQUETAS = {
  completo: { texto: 'PAGO CONFIRMADO', tono: 'green' },
  parcial: { texto: 'PAGO PARCIAL', tono: 'amber' },
  final: { texto: 'FINANCIACIÓN FINALIZADA', tono: 'green' }
};

const dibujarEncabezado = (doc, datos, emitidoEn) => {
  setFill(doc, C.blue900);
  doc.rect(0, 0, PAGE_W, 32, 'F');

  // marca
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const anchoMarca = doc.getTextWidth('AUTOMÓVILES') + 2.2 * 10;
  const centro = MARGIN + anchoMarca / 2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  setText(doc, C.white);
  doc.text('RV', centro, 18, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  setText(doc, C.blue200);
  drawSpaced(doc, 'AUTOMÓVILES', MARGIN, 23.8, { space: 2.2, size: 7.5 });
  doc.setDrawColor(...C.blue200);
  doc.setLineWidth(0.2);
  doc.line(centro - 12, 27.6, centro - 3, 27.6);
  doc.line(centro + 3, 27.6, centro + 12, 27.6);
  setFill(doc, C.blue200);
  doc.circle(centro, 27.6, 0.6, 'F');

  // cuota arriba a la derecha
  const principal = `Cuota N.º ${datos.cuota.numero}`;
  const secundario = ` de ${datos.cuota.total}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  const w1 = doc.getTextWidth(principal);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(15);
  const w2 = doc.getTextWidth(secundario);
  const x0 = PAGE_W - MARGIN - (w1 + w2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  setText(doc, C.white);
  doc.text(principal, x0, 19.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(15);
  setText(doc, C.blue200);
  doc.text(secundario, x0 + w1, 19.5);

  doc.setFontSize(8.5);
  doc.text(`Emitido el ${fechaLarga(emitidoEn)}`, PAGE_W - MARGIN, 26.5, { align: 'right' });
};

const dibujarEtiqueta = (doc, y, estado) => {
  const { texto, tono } = ETIQUETAS[estado] || ETIQUETAS.completo;
  const t = TONES[tono];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  const w = doc.getTextWidth(texto) + 0.5 * texto.length + 14;
  setFill(doc, t.bg);
  doc.roundedRect(MARGIN, y, w, 7.5, 3.75, 3.75, 'F');
  setFill(doc, t.main);
  doc.circle(MARGIN + 5, y + 3.75, 1, 'F');
  setText(doc, t.dark);
  spaced(doc, 0.5, () => doc.text(texto, MARGIN + 8.5, y + 5.1));
  return y + 7.5 + 5.5;
};

const dibujarTarjeta = (doc, x, y, ancho, titulo, filas) => {
  const alto = 35.5;
  setFill(doc, C.g50);
  doc.setDrawColor(...C.g200);
  doc.setLineWidth(0.3);
  doc.roundedRect(x, y, ancho, alto, 2.2, 2.2, 'FD');
  doc.setFont('helvetica', 'bold');
  setText(doc, C.blue900);
  drawSpaced(doc, titulo.toUpperCase(), x + 5, y + 7, { space: 0.7, size: 7.5 });
  filas.forEach(([etiqueta, texto], i) => {
    const yy = y + 13.8 + i * 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    setText(doc, C.g500);
    doc.text(etiqueta, x + 5, yy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    setText(doc, C.ink);
    doc.text(recortar(doc, texto, ancho - 33), x + 27, yy);
  });
  return alto;
};

const dibujarTotales = (doc, y, datos) => {
  const ancho = 84;
  const x = PAGE_W - MARGIN - ancho;
  const filas = [
    ['Monto de la cuota', formatCurrency(datos.cuota.monto), false],
    ['Monto abonado', formatCurrency(datos.cuota.abonado), false],
    ['Saldo de la cuota', formatCurrency(datos.cuota.saldo), datos.cuota.saldo > 0]
  ];
  filas.forEach(([etiqueta, importe, alerta], i) => {
    const yy = y + i * 6.4;
    doc.setFont('helvetica', alerta ? 'bold' : 'normal');
    doc.setFontSize(9);
    setText(doc, alerta ? C.amberDark : C.g600);
    doc.text(etiqueta, x + 1, yy + 4.4);
    doc.text(importe, x + ancho - 1, yy + 4.4, { align: 'right' });
    doc.setDrawColor(...C.g100);
    doc.setLineWidth(0.25);
    doc.line(x, yy + 6.4, x + ancho, yy + 6.4);
  });
  const yy = y + 3 * 6.4 + 2.6;
  setFill(doc, C.blue900);
  doc.roundedRect(x, yy, ancho, 12, 2.4, 2.4, 'F');
  setText(doc, C.white);
  doc.setFont('helvetica', 'bold');
  drawSpaced(doc, 'TOTAL PAGADO', x + 5, yy + 7.4, { space: 0.9, size: 7.5 });
  doc.setFontSize(15);
  doc.text(formatCurrency(datos.cuota.abonado), x + ancho - 5, yy + 8.1, { align: 'right' });
  return yy + 12;
};

const dibujarEstadoPlan = (doc, y, datos) => {
  if (datos.estado === 'final') {
    setFill(doc, [240, 253, 244]);
    doc.setDrawColor(...[187, 247, 208]);
    doc.setLineWidth(0.3);
    doc.roundedRect(MARGIN, y, CONTENT_W, 17, 2.4, 2.4, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    setText(doc, C.greenDark);
    doc.text('Financiación finalizada', MARGIN + 7, y + 10.8);
    return y + 17;
  }

  const alto = 23.5;
  setFill(doc, C.white);
  doc.setDrawColor(...C.g200);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN, y, CONTENT_W, alto, 2.4, 2.4, 'FD');

  const { cuotasPagadas, totalCuotas, saldoRestante, proximoVencimiento } = datos.plan;
  const columnas = [MARGIN + 7, MARGIN + 74, MARGIN + 122];

  doc.setFont('helvetica', 'bold');
  setText(doc, C.g500);
  drawSpaced(doc, 'CUOTAS PAGADAS', columnas[0], y + 7, { space: 0.4, size: 6.8 });
  drawSpaced(doc, 'SALDO RESTANTE DEL PLAN', columnas[1], y + 7, { space: 0.4, size: 6.8 });
  drawSpaced(doc, 'PRÓXIMO VENCIMIENTO', columnas[2], y + 7, { space: 0.4, size: 6.8 });

  doc.setFontSize(13);
  setText(doc, C.ink);
  doc.text(`${cuotasPagadas} de ${totalCuotas}`, columnas[0], y + 13.6);
  doc.text(formatCurrency(saldoRestante), columnas[1], y + 13.6);
  doc.text(proximoVencimiento ? fechaMediana(proximoVencimiento) : '-', columnas[2], y + 13.6);

  // barra de avance
  const porcentaje = totalCuotas > 0 ? (cuotasPagadas / totalCuotas) * 100 : 0;
  setFill(doc, C.g200);
  doc.roundedRect(columnas[0], y + 16.2, 56, 2, 1, 1, 'F');
  if (porcentaje > 0) {
    setFill(doc, C.blue700);
    doc.roundedRect(columnas[0], y + 16.2, Math.max(2, (56 * porcentaje) / 100), 2, 1, 1, 'F');
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.3);
  setText(doc, C.g500);
  doc.text(`${porcentajeTexto(porcentaje)} del plan completado`, columnas[0], y + 21.2);
  const restantes = totalCuotas - cuotasPagadas;
  doc.text(`${restantes} ${restantes === 1 ? 'cuota por vencer' : 'cuotas por vencer'}`, columnas[1], y + 18.4);
  return y + alto;
};

export const crearPdfRecibo = (recibo, empresa = {}) => {
  const { datos, emitidoEn } = recibo;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: `Recibo de pago - Cuota ${datos.cuota.numero}`, author: 'RV Automóviles' });

  dibujarEncabezado(doc, datos, emitidoEn);
  let y = dibujarEtiqueta(doc, 39.5, datos.estado);

  // cliente y vehículo
  const ancho = (CONTENT_W - 5) / 2;
  dibujarTarjeta(doc, MARGIN, y, ancho, 'Datos del cliente', [
    ['Nombre', valor(datos.cliente.nombre)],
    ['Cédula', valor(datos.cliente.cedula)],
    ['Teléfono', valor(datos.cliente.telefono)],
    ['Correo', valor(datos.cliente.email)]
  ]);
  const alto = dibujarTarjeta(doc, MARGIN + ancho + 5, y, ancho, 'Vehículo', [
    ['Modelo', nombreModelo(datos.vehiculo)],
    ['Año', valor(datos.vehiculo.anio)],
    ['Matrícula', valor(datos.vehiculo.matricula)],
    ['Color', valor(datos.vehiculo.color)]
  ]);
  y += alto;

  // detalle del pago
  y = drawSectionTitle(doc, y + 2, 'Detalle del pago');
  const subtitulo = `${nombreModelo(datos.vehiculo)}${datos.vehiculo.matricula ? `  ·  ${datos.vehiculo.matricula}` : ''}`;
  const titulo = 'Recibo de pago';
  tabla(doc, titulo, {
    startY: y + 1,
    head: [['CONCEPTO', 'VENCIMIENTO', 'FECHA DE PAGO', 'IMPORTE']],
    body: [['', fechaCorta(datos.cuota.vencimiento), fechaCorta(datos.cuota.fechaPago), formatCurrency(datos.cuota.abonado)]],
    columnStyles: {
      0: { cellWidth: 74 },
      1: { cellWidth: 34 },
      2: { cellWidth: 34 },
      3: { cellWidth: 38, halign: 'right', fontStyle: 'bold', textColor: C.ink }
    },
    styles: { fontSize: 8.8, textColor: C.g700, cellPadding: { top: 3.4, bottom: 3.4, left: 3, right: 3 }, lineColor: C.g200, lineWidth: { bottom: 0.2 }, valign: 'middle' },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) data.cell.text = ['', ''];
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 0) return;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      setText(doc, C.ink);
      doc.text(`Cuota N.º ${datos.cuota.numero} de ${datos.cuota.total}`, data.cell.x + 3, data.cell.y + 5.9);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      setText(doc, C.g500);
      doc.text(recortar(doc, subtitulo, 68), data.cell.x + 3, data.cell.y + 10.2);
    }
  });
  y = doc.lastAutoTable.finalY + 4;

  y = dibujarTotales(doc, y, datos) + 5;

  if (datos.estado === 'parcial') {
    const saldo = formatCurrency(datos.cuota.saldo);
    const texto = datos.saldoTrasladadoACuota
      ? `Se registró un pago parcial. El saldo de ${saldo} se suma a la cuota N.º ${datos.saldoTrasladadoACuota}.`
      : `Se registró un pago parcial. El saldo de ${saldo} continúa pendiente de pago.`;
    y = drawCalloutBox(doc, y, 'Pago parcial', texto, 'amber');
  }

  y = drawSectionTitle(doc, y, 'Estado de la financiación');
  y = dibujarEstadoPlan(doc, y + 1, datos) + 4;

  // últimos pagos
  y = drawSectionTitle(doc, y, 'Últimos pagos registrados');
  tabla(doc, titulo, {
    startY: y + 1,
    head: [['CUOTA', 'VENCIMIENTO', 'FECHA DE PAGO', 'ESTADO', 'IMPORTE']],
    styles: { fontSize: 8.3, textColor: C.g700, cellPadding: { top: 1.9, bottom: 1.9, left: 3, right: 3 }, lineColor: C.g200, lineWidth: { bottom: 0.2 }, valign: 'middle' },
    body: datos.historial.map((h) => [`N.º ${h.numero} de ${datos.cuota.total}`, fechaCorta(h.vencimiento), fechaCorta(h.fechaPago), '', formatCurrency(h.monto)]),
    columnStyles: {
      0: { cellWidth: 44 },
      1: { cellWidth: 34 },
      2: { cellWidth: 34 },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 38, halign: 'right' }
    },
    didParseCell: (data) => {
      if (data.section !== 'body') return;
      const h = datos.historial[data.row.index];
      const actual = h.numero === datos.cuota.numero;
      if (actual) {
        data.cell.styles.fillColor = C.blue50;
        data.cell.styles.fontStyle = 'bold';
      }
      if (data.column.index === 0 && actual) data.cell.text = [`N.º ${h.numero} de ${datos.cuota.total}   (este recibo)`];
      if (data.column.index === 3) data.cell.text = [''];
    },
    didDrawCell: (data) => {
      if (data.section !== 'body' || data.column.index !== 3) return;
      const h = datos.historial[data.row.index];
      const parcial = h.estado === 'Parcial';
      const t = TONES[parcial ? 'amber' : 'green'];
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      const w = doc.getTextWidth(h.estado) + 6;
      const x = data.cell.x + (data.cell.width - w) / 2;
      const yy = data.cell.y + (data.cell.height - 4.8) / 2;
      setFill(doc, t.bg);
      doc.roundedRect(x, yy, w, 4.8, 2.4, 2.4, 'F');
      setText(doc, t.dark);
      doc.text(h.estado, x + w / 2, yy + 3.4, { align: 'center' });
    }
  });

  // pie
  const yPie = 272;
  doc.setDrawColor(...C.g200);
  doc.setLineWidth(0.3);
  doc.line(MARGIN, yPie, PAGE_W - MARGIN, yPie);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setText(doc, C.ink);
  doc.text('RV Automóviles', MARGIN, yPie + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  setText(doc, C.g600);
  if (empresa.direccion) doc.text(empresa.direccion, MARGIN, yPie + 10.5);
  if (empresa.telefono) {
    doc.text('Consultas', PAGE_W - MARGIN, yPie + 6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    setText(doc, C.ink);
    doc.text(empresa.telefono, PAGE_W - MARGIN, yPie + 10.5, { align: 'right' });
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  setText(doc, C.g400);
  doc.text('Comprobante de pago generado automáticamente por el sistema de gestión de RV Automóviles. Documento no fiscal.', PAGE_W / 2, yPie + 17, { align: 'center' });

  const matricula = String(datos.vehiculo.matricula || '').replace(/[^A-Za-z0-9]/g, '');
  const fecha = new Date(datos.cuota.fechaPago || emitidoEn || Date.now()).toISOString().slice(0, 10);
  const fileName = `RV_Recibo_Cuota${datos.cuota.numero}${matricula ? `_${matricula}` : ''}_${fecha}.pdf`;
  return { doc, fileName };
};

