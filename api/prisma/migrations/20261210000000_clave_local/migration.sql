-- Carga sin señal del servicio de auxilio: cada viaje o gasto cargado desde el celular lleva una clave unica,
-- para que si el envio se repite (por ejemplo, se corto la señal justo al responder) no se cargue dos veces.

-- AlterTable
ALTER TABLE "TrabajoAuxilio" ADD COLUMN     "claveLocal" TEXT;

-- AlterTable
ALTER TABLE "GastoAuxilio" ADD COLUMN     "claveLocal" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "TrabajoAuxilio_claveLocal_key" ON "TrabajoAuxilio"("claveLocal");

-- CreateIndex
CREATE UNIQUE INDEX "GastoAuxilio_claveLocal_key" ON "GastoAuxilio"("claveLocal");
