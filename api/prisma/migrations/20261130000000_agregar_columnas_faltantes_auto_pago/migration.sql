-- Columnas que el esquema ya usa pero que nunca tuvieron migración.
-- En la base de producción ya existen (se crearon sin migración); por eso se usa IF NOT EXISTS:
-- la migración no hace nada ahí y completa las bases nuevas.

-- AlterTable
ALTER TABLE "Auto" ADD COLUMN IF NOT EXISTS "color" TEXT;
ALTER TABLE "Auto" ADD COLUMN IF NOT EXISTS "departamento" TEXT;
ALTER TABLE "Auto" ADD COLUMN IF NOT EXISTS "kilometraje" INTEGER;
ALTER TABLE "Auto" ADD COLUMN IF NOT EXISTS "tipoDocumento" TEXT;
ALTER TABLE "Auto" ADD COLUMN IF NOT EXISTS "valorPatente" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Pago" ADD COLUMN IF NOT EXISTS "comentario" TEXT;
