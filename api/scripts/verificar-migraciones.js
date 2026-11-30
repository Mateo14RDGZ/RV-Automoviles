// Compara las migraciones del proyecto con las que tiene aplicadas la base de datos (DATABASE_URL).
// Uso: npm run db:verificar
// Códigos de salida: 0 = la base está al día, 1 = faltan migraciones, 2 = no se pudo comprobar.
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const carpetaMigraciones = path.join(__dirname, '..', 'prisma', 'migrations');

const migracionesDelProyecto = () =>
  fs
    .readdirSync(carpetaMigraciones)
    .filter((nombre) => fs.statSync(path.join(carpetaMigraciones, nombre)).isDirectory())
    .sort();

(async () => {
  if (!process.env.DATABASE_URL) {
    console.error('Falta la variable DATABASE_URL (la dirección de la base de datos).');
    process.exit(2);
  }

  const prisma = new PrismaClient({ log: [] });
  try {
    const delProyecto = migracionesDelProyecto();
    let aplicadas;
    try {
      const filas = await prisma.$queryRawUnsafe('SELECT migration_name, finished_at FROM _prisma_migrations');
      aplicadas = filas.filter((fila) => fila.finished_at).map((fila) => fila.migration_name);
    } catch (error) {
      console.log('Esta base no tiene historial de migraciones (se armó sin usarlas), así que no se puede comprobar cuáles faltan.');
      console.log('Cuando el código use columnas o tablas nuevas, aplica antes el SQL de la migración correspondiente:');
      console.log(`  ${carpetaMigraciones}`);
      process.exit(2);
    }

    const pendientes = delProyecto.filter((nombre) => !aplicadas.includes(nombre));
    if (pendientes.length === 0) {
      console.log(`La base está al día (${delProyecto.length} migraciones aplicadas).`);
      return;
    }

    console.log('Faltan aplicar estas migraciones en la base:');
    pendientes.forEach((nombre) => console.log(`  - ${nombre}`));
    console.log('Para aplicarlas: npm run prisma:migrate:deploy');
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
})().catch((error) => {
  console.error('No se pudo comprobar la base:', error.message);
  process.exit(2);
});
