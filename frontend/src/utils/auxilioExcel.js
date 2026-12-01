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
  { titulo: 'CARGADO POR', ancho: 22 },
  { titulo: 'COBRO', ancho: 12 }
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
const nuevoLibro = (ExcelJS) => {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'RV Automóviles';
  libro.created = new Date();
  return libro;
};

// Agrega al libro la hoja con los trabajos de un tipo (seguros o particulares)
const llenarHojaTrabajos = (libro, { tipo, trabajos, config = {}, periodo = '' }) => {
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
      t.observaciones || '', fechaCorta(t.fecha), t.cargadoPorNombre || '', t.cobrado ? 'Cobrado' : 'Pendiente'
    ];
    valores.forEach((valor, j) => {
      const celda = hoja.getCell(fila, j + 1);
      celda.value = valor;
      celda.border = BORDES;
      celda.alignment = { vertical: 'middle', wrapText: j === 9, horizontal: [4, 5, 7, 8].includes(j) ? 'right' : j === 6 || j === 10 || j === 12 ? 'center' : 'left' };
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
};

export const armarLibroAuxilio = (ExcelJS, args) => {
  const libro = nuevoLibro(ExcelJS);
  llenarHojaTrabajos(libro, args);
  return libro;
};

const CATEGORIAS = {
  gasoil: 'Gasoil', mantenimiento: 'Mantenimiento y reparaciones', neumaticos: 'Neumáticos', peajes: 'Peajes', otros: 'Otros'
};
const redondear = (v) => Math.round((Number(v) || 0) * 100) / 100;
const relleno = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

// Agrega la hoja de gastos
const llenarHojaGastos = (libro, { gastos, periodo = '' }) => {
  const hoja = libro.addWorksheet('Gastos', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 }
  });
  const columnas = [['FECHA', 13], ['CATEGORÍA', 30], ['DETALLE', 40], ['LITROS', 11], ['MONTO', 15], ['CARGADO POR', 22]];
  columnas.forEach(([, ancho], i) => { hoja.getColumn(i + 1).width = ancho; });
  hoja.mergeCells(1, 1, 1, columnas.length);
  hoja.getCell(1, 1).value = 'Servicio de auxilio - Gastos';
  hoja.getCell(1, 1).font = { bold: true, size: 16, color: { argb: AZUL } };
  hoja.getRow(1).height = 26;
  hoja.mergeCells(2, 1, 2, columnas.length);
  hoja.getCell(2, 1).value = periodo ? `Período: ${periodo}` : '';
  hoja.getCell(2, 1).font = { size: 11, color: { argb: 'FF4B5563' } };
  columnas.forEach(([titulo], i) => {
    const celda = hoja.getCell(4, i + 1);
    celda.value = titulo;
    celda.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    celda.fill = relleno(AZUL);
    celda.alignment = { horizontal: 'center', vertical: 'middle' };
    celda.border = BORDES;
  });
  hoja.getRow(4).height = 22;
  const ordenados = [...gastos].sort((a, b) => (a.fecha === b.fecha ? a.id - b.id : a.fecha < b.fecha ? -1 : 1));
  ordenados.forEach((g, i) => {
    const fila = 5 + i;
    const valores = [fechaCorta(g.fecha), CATEGORIAS[g.categoria] || g.categoria, g.descripcion || '', numero(g.litros), numero(g.monto), g.cargadoPorNombre || ''];
    valores.forEach((valor, j) => {
      const celda = hoja.getCell(fila, j + 1);
      celda.value = valor;
      celda.border = BORDES;
      celda.alignment = { vertical: 'middle', horizontal: j === 0 ? 'center' : j === 3 || j === 4 ? 'right' : 'left', wrapText: j === 2 };
      if (j === 3 || j === 4) celda.numFmt = FORMATO_IMPORTE;
      if (i % 2 === 1) celda.fill = relleno(GRIS);
    });
  });
  const filaTotal = 5 + ordenados.length;
  for (let col = 1; col <= columnas.length; col += 1) {
    const celda = hoja.getCell(filaTotal, col);
    celda.fill = relleno(AZUL_CLARO);
    celda.border = BORDES;
    celda.font = { bold: true, color: { argb: AZUL } };
  }
  hoja.getCell(filaTotal, 1).value = `TOTALES (${ordenados.length} ${ordenados.length === 1 ? 'gasto' : 'gastos'})`;
  hoja.mergeCells(filaTotal, 1, filaTotal, 3);
  [[4, 'litros'], [5, 'monto']].forEach(([col, campo]) => {
    const letra = String.fromCharCode(64 + col);
    const suma = redondear(ordenados.reduce((acc, g) => acc + (numero(g[campo]) || 0), 0));
    const celda = hoja.getCell(filaTotal, col);
    celda.value = ordenados.length ? { formula: `SUM(${letra}5:${letra}${filaTotal - 1})`, result: suma } : 0;
    celda.numFmt = FORMATO_IMPORTE;
    celda.alignment = { horizontal: 'right' };
  });
  hoja.getRow(filaTotal).height = 22;
};

// Agrega la hoja de resumen general con los numeros del reporte
const llenarHojaResumen = (libro, { resumen, periodo = '' }) => {
  const hoja = libro.addWorksheet('Resumen', { views: [{ showGridLines: false }], pageSetup: { orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  [38, 18, 18, 18].forEach((ancho, i) => { hoja.getColumn(i + 1).width = ancho; });
  hoja.mergeCells(1, 1, 1, 4);
  hoja.getCell(1, 1).value = 'Servicio de auxilio - Resumen general';
  hoja.getCell(1, 1).font = { bold: true, size: 16, color: { argb: AZUL } };
  hoja.getRow(1).height = 26;
  hoja.mergeCells(2, 1, 2, 4);
  hoja.getCell(2, 1).value = periodo ? `Período: ${periodo}` : '';
  hoja.getCell(2, 1).font = { size: 11, color: { argb: 'FF4B5563' } };

  let f = 4;
  const seccion = (titulo) => {
    hoja.mergeCells(f, 1, f, 4);
    const c = hoja.getCell(f, 1);
    c.value = titulo;
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    c.fill = relleno(AZUL);
    hoja.getRow(f).height = 20;
    f += 1;
  };
  const cabecera = (titulos) => {
    titulos.forEach((t, i) => {
      const c = hoja.getCell(f, i + 1);
      c.value = t;
      c.font = { bold: true, color: { argb: AZUL } };
      c.fill = relleno(AZUL_CLARO);
      c.border = BORDES;
      c.alignment = { horizontal: i === 0 ? 'left' : 'right' };
    });
    f += 1;
  };
  // formatos: 'i' importe, 'n' entero, 'p' porcentaje, 't' texto
  const fila = (valores, formatos, fuerte = false) => {
    valores.forEach((v, i) => {
      const c = hoja.getCell(f, i + 1);
      c.value = v;
      c.border = BORDES;
      c.alignment = { horizontal: i === 0 ? 'left' : 'right' };
      if (formatos[i] === 'i') c.numFmt = FORMATO_IMPORTE;
      if (formatos[i] === 'n') c.numFmt = '#,##0';
      if (formatos[i] === 'p') c.numFmt = '0%';
      if (fuerte) c.font = { bold: true };
    });
    f += 1;
    return f - 1;
  };
  const ratio = (a, b) => (b > 0 ? a / b : 0);

  seccion('RESULTADO');
  const filaGanado = fila(['Ganado en viajes', redondear(resumen.ingresos.total)], ['t', 'i']);
  const filaGastado = fila(['Gastado', redondear(resumen.gastos.total)], ['t', 'i']);
  fila(['Resultado (ganancia o pérdida)', { formula: `B${filaGanado}-B${filaGastado}`, result: redondear(resumen.balance) }], ['t', 'i'], true);
  if (resumen.cobro) {
    fila(['Ya cobrado', redondear(resumen.cobro.cobrado.total)], ['t', 'i']);
    fila(['Pendiente de cobro', redondear(resumen.cobro.pendiente.total)], ['t', 'i']);
  }
  f += 1;

  seccion('LO GANADO, POR TIPO DE VIAJE');
  cabecera(['Tipo', 'Viajes', 'Total']);
  const i1 = fila(['Seguros', resumen.porTipo.seguro.cantidad, redondear(resumen.porTipo.seguro.total)], ['t', 'n', 'i']);
  const i2 = fila(['Particulares', resumen.porTipo.particular.cantidad, redondear(resumen.porTipo.particular.total)], ['t', 'n', 'i']);
  fila(['Total', { formula: `SUM(B${i1}:B${i2})`, result: resumen.ingresos.cantidad }, { formula: `SUM(C${i1}:C${i2})`, result: redondear(resumen.ingresos.total) }], ['t', 'n', 'i'], true);
  f += 1;

  seccion('DETALLE DE LO GANADO');
  fila(['Movidas', redondear(resumen.ingresos.movida)], ['t', 'i']);
  fila(['Km extras', redondear(resumen.ingresos.kmExtras)], ['t', 'i']);
  fila(['Otros', redondear(resumen.ingresos.otros)], ['t', 'i']);
  fila(['Viajes con peajes', resumen.ingresos.conPeajes], ['t', 'n']);
  f += 1;

  seccion('GASOIL');
  fila(['Total gastado', redondear(resumen.gastos.gasoil.total)], ['t', 'i']);
  fila(['Litros cargados', redondear(resumen.gastos.gasoil.litros)], ['t', 'i']);
  fila(['Precio promedio por litro', resumen.gastos.gasoil.precioPorLitro === null ? '-' : redondear(resumen.gastos.gasoil.precioPorLitro)], ['t', 'i']);
  fila(['Parte de los gastos', ratio(resumen.gastos.gasoil.total, resumen.gastos.total)], ['t', 'p']);
  fila(['Parte de lo ganado', ratio(resumen.gastos.gasoil.total, resumen.ingresos.total)], ['t', 'p']);
  f += 1;

  seccion('GASTOS POR CATEGORÍA');
  cabecera(['Categoría', 'Gastos', 'Total', '% de los gastos']);
  if (resumen.gastos.porCategoria.length === 0) {
    fila(['Sin gastos en el período', '', '', ''], ['t', 't', 't', 't']);
  } else {
    const c1 = f;
    resumen.gastos.porCategoria.forEach((c) => fila([CATEGORIAS[c.categoria] || c.categoria, c.cantidad, redondear(c.total), ratio(c.total, resumen.gastos.total)], ['t', 'n', 'i', 'p']));
    const c2 = f - 1;
    fila(['Total', { formula: `SUM(B${c1}:B${c2})`, result: resumen.gastos.cantidad }, { formula: `SUM(C${c1}:C${c2})`, result: redondear(resumen.gastos.total) }, ''], ['t', 'n', 'i', 't'], true);
  }
  f += 1;

  if (resumen.porMes.length > 1) {
    seccion('MES A MES');
    cabecera(['Mes', 'Ganado', 'Gastado', 'Resultado']);
    resumen.porMes.forEach((m) => {
      const fm = f;
      fila([nombrePeriodo(m.mes), redondear(m.ingresos), redondear(m.gastos), { formula: `B${fm}-C${fm}`, result: redondear(m.balance) }], ['t', 'i', 'i', 'i']);
    });
    f += 1;
  }

  if (resumen.porChofer.length > 0) {
    seccion('POR QUIÉN SE CARGÓ');
    cabecera(['Nombre', 'Viajes', 'Total']);
    resumen.porChofer.forEach((c) => fila([c.nombre, c.cantidad, redondear(c.total)], ['t', 'n', 'i']));
  }
};

// Libro con todo junto: resumen, seguros, particulares y gastos
export const armarLibroCompleto = (ExcelJS, { trabajos, gastos, resumen, config = {}, periodo = '' }) => {
  const libro = nuevoLibro(ExcelJS);
  llenarHojaResumen(libro, { resumen, periodo });
  ['seguro', 'particular'].forEach((tipo) => {
    llenarHojaTrabajos(libro, { tipo, trabajos: trabajos.filter((t) => t.tipo === tipo), config: config[tipo] || {}, periodo });
  });
  llenarHojaGastos(libro, { gastos, periodo });
  return libro;
};

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// ¿Este celular o navegador puede mandar un archivo con el menu de compartir (WhatsApp, mail, etc.)?
export const puedeCompartirArchivos = () => {
  try {
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof navigator.share !== 'function') return false;
    return navigator.canShare({ files: [new File([new Uint8Array(1)], 'prueba.xlsx', { type: TIPO_XLSX })] });
  } catch {
    return false;
  }
};

// Entrega el archivo: lo descarga o abre el menu de compartir. Devuelve el nombre, o null si se canceló el envío.
const entregarArchivo = async (buffer, nombre, accion) => {
  if (accion === 'compartir') {
    try {
      await navigator.share({ files: [new File([buffer], nombre, { type: TIPO_XLSX })], title: nombre });
      return nombre;
    } catch (error) {
      if (error && error.name === 'AbortError') return null;
      throw error;
    }
  }
  const blob = new Blob([buffer], { type: TIPO_XLSX });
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

// Genera el Excel completo y lo descarga (o lo comparte). `sufijo` identifica el periodo en el nombre del archivo.
export const descargarExcelCompleto = async ({ trabajos, gastos, resumen, config, periodo, sufijo, accion = 'descargar' }) => {
  const ExcelJS = (await import('exceljs')).default;
  const libro = armarLibroCompleto(ExcelJS, { trabajos, gastos, resumen, config, periodo });
  return entregarArchivo(await libro.xlsx.writeBuffer(), `RV_Auxilio_Completo_${sufijo}.xlsx`, accion);
};

// Genera el Excel de un tipo (seguros o particulares) y lo descarga o lo comparte. Devuelve el nombre del archivo.
export const descargarExcelAuxilio = async ({ tipo, trabajos, config, mes, accion = 'descargar' }) => {
  const ExcelJS = (await import('exceljs')).default;
  const libro = armarLibroAuxilio(ExcelJS, { tipo, trabajos, config, periodo: nombrePeriodo(mes) });
  return entregarArchivo(await libro.xlsx.writeBuffer(), `RV_Auxilio_${TITULOS_AUXILIO[tipo]}_${mes}.xlsx`, accion);
};
