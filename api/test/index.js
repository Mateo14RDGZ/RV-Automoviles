// Ejecuta todas las pruebas automáticas de esta carpeta (archivos *.test.js).
const fs = require('node:fs');
const path = require('node:path');

fs.readdirSync(__dirname)
  .filter((archivo) => archivo.endsWith('.test.js'))
  .forEach((archivo) => require(path.join(__dirname, archivo)));
