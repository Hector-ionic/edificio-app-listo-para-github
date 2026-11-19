-- CreateEnum
CREATE TYPE "Genero" AS ENUM ('MASCULINO', 'FEMENINO', 'OTRO');

-- CreateTable
CREATE TABLE "Propietario" (
    "id" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "documentoIdentidad" TEXT NOT NULL,
    "genero" "Genero" NOT NULL,
    "telefono" TEXT NOT NULL,
    "tieneWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Propietario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PropietarioUnidad" (
    "id" TEXT NOT NULL,
    "propietarioId" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "cantidadHabitantes" INTEGER NOT NULL DEFAULT 1,
    "fechaAdquisicion" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PropietarioUnidad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Propietario_documentoIdentidad_key" ON "Propietario"("documentoIdentidad");

-- CreateIndex
CREATE INDEX "Propietario_apellidos_idx" ON "Propietario"("apellidos");

-- CreateIndex
CREATE INDEX "Propietario_documentoIdentidad_idx" ON "Propietario"("documentoIdentidad");

-- CreateIndex
CREATE INDEX "PropietarioUnidad_propietarioId_idx" ON "PropietarioUnidad"("propietarioId");

-- CreateIndex
CREATE INDEX "PropietarioUnidad_unidadId_idx" ON "PropietarioUnidad"("unidadId");

-- CreateIndex
CREATE UNIQUE INDEX "PropietarioUnidad_propietarioId_unidadId_key" ON "PropietarioUnidad"("propietarioId", "unidadId");

-- AddForeignKey
ALTER TABLE "PropietarioUnidad" ADD CONSTRAINT "PropietarioUnidad_propietarioId_fkey" FOREIGN KEY ("propietarioId") REFERENCES "Propietario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PropietarioUnidad" ADD CONSTRAINT "PropietarioUnidad_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "Unidad"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
