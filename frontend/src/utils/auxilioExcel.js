// Excel de las planillas de auxilio (seguros y particulares), con el mismo orden de columnas
// que la planilla que se usaba a mano. La biblioteca se carga solo al descargar.

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const TITULOS_AUXILIO = { seguro: 'Seguros', particular: 'Particulares' };

const AZUL = 'FF1F4E9D';
const AZUL_CLARO = 'FFE8EEF8';
const GRIS = 'FFF3F4F6';
const BORDE = { style: 'thin', color: { argb: 'FFB8C2D4' } };
const BORDES = { top: BORDE, left: BORDE, bottom: BORDE, right: BORDE };
const FORMATO_IMPORTE = '#,##0.00;-#,##0.00;"-"';

const COLUMNAS = [
  { titulo: 'MATRÍCULA', ancho: 14 },
  { titulo: 'MARCA', ancho: 22 },
  { titulo: 'ORIGEN', ancho: 24 },
  { titulo: 'DESTINO', ancho: 24 },
  { titulo: 'MOVIDA', ancho: 12 },
  { titulo: 'KM EXTRAS', ancho: 12 },
  { titulo: 'PEAJES', ancho: 10 },
  { titulo: 'OTROS', ancho: 12 },
  { titulo: 'TOTAL', ancho: 14 },
  { titulo: 'OBSERVACIONES', ancho: 34 },
  { titulo: 'FECHA', ancho: 13 },
  { titulo: 'CARGADO POR', ancho: 22 }
];

const numero = (valor) => (valor === null || valor === undefined || valor === '' ? null : Number(valor));

const totalDe = (t) =>
  Math.round(((numero(t.movida) || 0) + (numero(t.kmExtras) || 0) + (numero(t.otros) || 0)) * 100) / 100;

const fechaCorta = (texto) => {
  const [anio, mes, dia] = String(texto).slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
};

export const nombrePeriodo = (mes) => {
  const [anio, numeroMes] = String(mes).split('-');
  return `${MESES[parseInt(numeroMes, 10) - 1] || ''} ${anio}`.trim();
};

// Arma el libro (sin descargarlo). `ExcelJS` se recibe para poder probarlo fuera del navegador.
export const armarLibroAuxilio = (ExcelJS, { tipo, trabajos, config = {}, periodo = '' }) => {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'RV Automóviles';
  libro.created = new Date();
  const hoja = libro.addWorksheet(TITULOS_AUXILIO[tipo] || 'Auxilio', {
    views: [{ state: 'frozen', ySplit: 7, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
  });
  COLUMNAS.forEach((c, i) => { hoja.getColumn(i + 1).width = c.ancho; });
  const ultima = COLUMNAS.length;

  // Titulo
  hoja.mergeCells(1, 1, 1, ultima);
  const titulo = hoja.getCell(1, 1);
  titulo.value = `Servicio de auxilio - ${TITULOS_AUXILIO[tipo] || ''}`;
  titulo.font = { bold: true, size: 16, color: { argb: AZUL } };
  hoja.getRow(1).height = 26;
  hoja.mergeCells(2, 1, 2, ultima);
  const subtitulo = hoja.getCell(2, 1);
  subtitulo.value = periodo ? `Período: ${periodo}` : '';
  subtitulo.font = { size: 11, color: { argb: 'FF4B5563' } };

  // Encabezado de la planilla: nombre, localidad y valores de referencia
  const rotulo = (fila, col, texto) => {
    const celda = hoja.getCell(fila, col);
    celda.value = texto;
    celda.font = { bold: true, color: { argb: AZUL } };
  };
  const dato = (fila, col, valor, importe = false) => {
    const celda = hoja.getCell(fila, col);
    celda.value = valor === null || valor === undefined || valor === '' ? '' : valor;
    celda.border = { bottom: { style: 'thin', color: { argb: AZUL } } };
    celda.font = { bold: true };
    if (importe) { celda.numFmt = FORMATO_IMPORTE; celda.alignment = { horizontal: 'right' }; }
  };
  rotulo(4, 1, 'Nombre');
  hoja.mergeCells(4, 2, 4, 3);
  dato(4, 2, config.nombre);
  rotulo(5, 1, 'Localidad');
  hoja.mergeCells(5, 2, 5, 3);
  dato(5, 2, config.localidad);
  rotulo(4, 6, 'MOVIDA $');
  dato(4, 8, numero(config.valorMovida), true);
  rotulo(5, 6, 'KM EXTRA $');
  dato(5, 8, numero(config.valorKmExtra), true);

  // Titulos de columnas
  const filaTitulos = 7;
  COLUMNAS.forEach((c, i) => {
    const celda = hoja.getCell(filaTitulos, i + 1);
    celda.value = c.titulo;
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
    celda.alignment = { horizontal: 'center', vertical: 'middle' };
    celda.border = BORDES;
  });
  hoja.getRow(filaTitulos).height = 22;

  // Trabajos en orden cronologico
  const ordenados = [...trabajos].sort((a, b) => (a.fecha === b.fecha ? a.id - b.id : a.fecha < b.fecha ? -1 : 1));
  ordenados.forEach((t, i) => {
    const fila = filaTitulos + 1 + i;
    const movida = numero(t.movida);
    const kmExtras = numero(t.kmExtras);
    const otros = numero(t.otros);
    const total = totalDe(t);
    const valores = [
      t.matricula, t.marca, t.origen, t.destino || '', movida, kmExtras, t.peajes ? 'Sí' : 'No', otros,
      { formula: `SUM(E${fila},F${fila},H${fila})`, result: total },
      t.observaciones || '', fechaCorta(t.fecha), t.cargadoPorNombre || ''
    ];
    valores.forEach((valor, j) => {
      const celda = hoja.getCell(fila, j + 1);
      celda.value = valor;
      celda.border = BORDES;
      celda.alignment = { vertical: 'middle', wrapText: j === 9, horizontal: [4, 5, 7, 8].includes(j) ? 'right' : j === 6 || j === 10 ? 'center' : 'left' };
      if ([4, 5, 7, 8].includes(j)) celda.numFmt = FORMATO_IMPORTE;
      if (i % 2 === 1) celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GRIS } };
    });
    hoja.getCell(fila, 9).font = { bold: true };
  });

  // Totales
  const filaTotales = filaTitulos + 1 + ordenados.length;
  const primera = filaTitulos + 1;
  const ultimaFila = filaTotales - 1;
  for (let col = 1; col <= ultima; col += 1) {
    const celda = hoja.getCell(filaTotales, col);
    celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL_CLARO } };
    celda.border = BORDES;
    celda.font = { bold: true, color: { argb: AZUL } };
  }
  hoja.getCell(filaTotales, 1).value = `TOTALES (${ordenados.length} ${ordenados.length === 1 ? 'trabajo' : 'trabajos'})`;
  hoja.mergeCells(filaTotales, 1, filaTotales, 4);
  [5, 6, 8, 9].forEach((col) => {
    const letra = String.fromCharCode(64 + col);
    const suma = ordenados.reduce((acc, t) => {
      const campo = col === 5 ? numero(t.movida) : col === 6 ? numero(t.kmExtras) : col === 8 ? numero(t.otros) : totalDe(t);
      return acc + (campo || 0);
    }, 0);
    const celda = hoja.getCell(filaTotales, col);
    celda.value = ordenados.length
      ? { formula: `SUM(${letra}${primera}:${letra}${ultimaFila})`, result: Math.round(suma * 100) / 100 }
      : 0;
    celda.numFmt = FORMATO_IMPORTE;
    celda.alignment = { horizontal: 'right' };
  });
  hoja.getRow(filaTotales).height = 22;

  return libro;
};

// Genera el Excel y lo descarga. Devuelve el nombre del archivo.
export const descargarExcelAuxilio = async ({ tipo, trabajos, config, mes }) => {
  const ExcelJS = (await import('exceljs')).default;
  const libro = armarLibroAuxilio(ExcelJS, { tipo, trabajos, config, periodo: nombrePeriodo(mes) });
  const buffer = await libro.xlsx.writeBuffer();
  const nombre = `RV_Auxilio_${TITULOS_AUXILIO[tipo]}_${mes}.xlsx`;
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nombre;
};
