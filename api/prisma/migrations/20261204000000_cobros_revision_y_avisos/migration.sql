-- AlterTable
ALTER TABLE "GastoAuxilio" ADD COLUMN     "revisado" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TrabajoAuxilio" ADD COLUMN     "cobrado" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "fechaCobro" TIMESTAMP(3),
ADD COLUMN     "revisado" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PushSuscripcion" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushSuscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PushSuscripcion_endpoint_key" ON "PushSuscripcion"("endpoint");

-- CreateIndex
CREATE INDEX "PushSuscripcion_usuarioId_idx" ON "PushSuscripcion"("usuarioId");

-- CreateIndex
CREATE INDEX "TrabajoAuxilio_cobrado_idx" ON "TrabajoAuxilio"("cobrado");


-- Los viajes particulares que ya estaban cargados se consideran cobrados (se cobran en el momento)
UPDATE "TrabajoAuxilio" SET "cobrado" = true WHERE "tipo" = 'particular';
