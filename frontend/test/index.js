// Ejecuta las pruebas automáticas de esta carpeta (archivos *.test.js).
// Cada archivo se empaqueta con esbuild (ya incluido con Vite) para poder importar el código de src/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const carpeta = path.dirname(fileURLToPath(import.meta.url));
const requerir = createRequire(import.meta.url);
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), 'rv-pruebas-'));

for (const archivo of fs.readdirSync(carpeta).filter((nombre) => nombre.endsWith('.test.js'))) {
  const salida = path.join(temporal, archivo.replace('.test.js', '.cjs'));
  await build({
    entryPoints: [path.join(carpeta, archivo)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    outfile: salida,
    logLevel: 'error'
  });
  requerir(salida);
}
