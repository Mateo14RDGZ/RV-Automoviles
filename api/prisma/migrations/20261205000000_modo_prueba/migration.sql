-- Modo prueba (Shift+P) del servicio de auxilio: lo cargado en modo prueba se guarda aparte y no cuenta en nada real.
-- Todo lo que ya estaba cargado queda como real (prueba = false).

-- AlterTable
ALTER TABLE "TrabajoAuxilio" ADD COLUMN     "prueba" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "GastoAuxilio" ADD COLUMN     "prueba" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "TrabajoAuxilio_prueba_idx" ON "TrabajoAuxilio"("prueba");

-- CreateIndex
CREATE INDEX "GastoAuxilio_prueba_idx" ON "GastoAuxilio"("prueba");
