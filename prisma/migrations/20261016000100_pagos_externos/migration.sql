CREATE TABLE "registro_pagos_externos" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "expensaId" TEXT NOT NULL REFERENCES "calculos_expensas"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "montoCentavos" INTEGER NOT NULL CHECK ("montoCentavos" > 0),
 "fechaPago" DATE NOT NULL,
 "pagador" TEXT NOT NULL,
 "referencia" TEXT NOT NULL,
 "registradoPor" TEXT NOT NULL,
 "claveOperacion" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "anuladoEn" TIMESTAMP(3), "anuladoPor" TEXT, "motivoAnulacion" TEXT,
 CONSTRAINT "anulacion_completa" CHECK (("anuladoEn" IS NULL AND "anuladoPor" IS NULL AND "motivoAnulacion" IS NULL) OR ("anuladoEn" IS NOT NULL AND "anuladoPor" IS NOT NULL AND "motivoAnulacion" IS NOT NULL))
);
CREATE UNIQUE INDEX "registro_pagos_externos_claveOperacion_key" ON "registro_pagos_externos"("claveOperacion");
CREATE INDEX "registro_pagos_externos_expensaId_fechaPago_idx" ON "registro_pagos_externos"("expensaId", "fechaPago");
