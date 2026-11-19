BEGIN;
ALTER TABLE "propietarios" ADD COLUMN "activo" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "fechaBaja" TIMESTAMP(3), ADD COLUMN "motivoBaja" TEXT;
ALTER TABLE "propietarios_unidades" ADD COLUMN "vigente" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "fechaBaja" TIMESTAMP(3);
CREATE TABLE "historial_propiedad" (
  "id" TEXT NOT NULL, "propietarioId" TEXT NOT NULL, "unidadId" TEXT NOT NULL,
  "fechaDesde" TIMESTAMP(3) NOT NULL, "fechaHasta" TIMESTAMP(3), "motivo" TEXT,
  "registradoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "historial_propiedad_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "historial_propiedad_fechas_check" CHECK ("fechaHasta" IS NULL OR "fechaHasta" >= "fechaDesde"),
  CONSTRAINT "historial_propiedad_propietarioId_fkey" FOREIGN KEY ("propietarioId") REFERENCES "propietarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "historial_propiedad_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "historial_propiedad_propietarioId_unidadId_fechaDesde_key" ON "historial_propiedad"("propietarioId", "unidadId", "fechaDesde");
CREATE INDEX "historial_propiedad_unidadId_fechaDesde_idx" ON "historial_propiedad"("unidadId", "fechaDesde");
CREATE INDEX "historial_propiedad_propietarioId_idx" ON "historial_propiedad"("propietarioId");
INSERT INTO "historial_propiedad" ("id", "propietarioId", "unidadId", "fechaDesde", "motivo")
SELECT 'previo_' || "id", "propietarioId", "unidadId", date_trunc('day', "fechaAdquisicion"), 'Registro de propiedad existente al incorporar el historial'
FROM "propietarios_unidades";
COMMIT;
