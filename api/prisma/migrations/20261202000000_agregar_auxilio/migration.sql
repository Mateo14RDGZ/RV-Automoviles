-- CreateTable
CREATE TABLE "TrabajoAuxilio" (
    "id" SERIAL NOT NULL,
    "tipo" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "matricula" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "destino" TEXT,
    "movida" DOUBLE PRECISION,
    "kmExtras" DOUBLE PRECISION,
    "peajes" BOOLEAN NOT NULL DEFAULT false,
    "otros" DOUBLE PRECISION,
    "total" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "cargadoPorId" INTEGER,
    "cargadoPorNombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrabajoAuxilio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuxilioConfig" (
    "tipo" TEXT NOT NULL,
    "nombre" TEXT,
    "localidad" TEXT,
    "valorMovida" DOUBLE PRECISION,
    "valorKmExtra" DOUBLE PRECISION,

    CONSTRAINT "AuxilioConfig_pkey" PRIMARY KEY ("tipo")
);

-- CreateTable
CREATE TABLE "ChoferAuxilio" (
    "id" SERIAL NOT NULL,
    "usuarioId" INTEGER NOT NULL,
    "nombre" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChoferAuxilio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TrabajoAuxilio_tipo_fecha_idx" ON "TrabajoAuxilio"("tipo", "fecha");

-- CreateIndex
CREATE INDEX "TrabajoAuxilio_cargadoPorId_idx" ON "TrabajoAuxilio"("cargadoPorId");

-- CreateIndex
CREATE UNIQUE INDEX "ChoferAuxilio_usuarioId_key" ON "ChoferAuxilio"("usuarioId");

