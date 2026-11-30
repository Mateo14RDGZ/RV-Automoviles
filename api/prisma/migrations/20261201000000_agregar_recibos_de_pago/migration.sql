-- CreateTable
CREATE TABLE "ReciboPago" (
    "id" SERIAL NOT NULL,
    "pagoId" INTEGER NOT NULL,
    "autoId" INTEGER NOT NULL,
    "datos" JSONB NOT NULL,
    "emitidoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eliminarDesde" TIMESTAMP(3),

    CONSTRAINT "ReciboPago_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReciboPago_pagoId_key" ON "ReciboPago"("pagoId");

-- CreateIndex
CREATE INDEX "ReciboPago_autoId_idx" ON "ReciboPago"("autoId");

-- AddForeignKey
ALTER TABLE "ReciboPago" ADD CONSTRAINT "ReciboPago_pagoId_fkey" FOREIGN KEY ("pagoId") REFERENCES "Pago"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReciboPago" ADD CONSTRAINT "ReciboPago_autoId_fkey" FOREIGN KEY ("autoId") REFERENCES "Auto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

