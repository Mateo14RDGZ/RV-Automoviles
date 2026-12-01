-- CreateTable
CREATE TABLE "GastoAuxilio" (
    "id" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "categoria" TEXT NOT NULL,
    "descripcion" TEXT,
    "monto" DOUBLE PRECISION NOT NULL,
    "litros" DOUBLE PRECISION,
    "cargadoPorId" INTEGER,
    "cargadoPorNombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GastoAuxilio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GastoAuxilio_fecha_idx" ON "GastoAuxilio"("fecha");

-- CreateIndex
CREATE INDEX "GastoAuxilio_cargadoPorId_idx" ON "GastoAuxilio"("cargadoPorId");

