-- CreateEnum
CREATE TYPE "Bloque" AS ENUM ('BLOQUE_A', 'BLOQUE_B');

-- CreateEnum
CREATE TYPE "Piso" AS ENUM ('SOTANO', 'PLANTA_BAJA', 'PISO_1', 'PISO_2', 'PISO_3', 'PISO_4', 'PISO_5', 'PISO_6', 'TERRAZA');

-- CreateEnum
CREATE TYPE "TipoUnidad" AS ENUM ('DEPARTAMENTO', 'DUPLEX', 'ESTUDIO', 'AREA_COMUN');

-- CreateEnum
CREATE TYPE "EstadoUnidad" AS ENUM ('HABITADO_PROPIETARIO', 'ALQUILADO', 'DESOCUPADO');

-- CreateTable
CREATE TABLE "Unidad" (
    "id" TEXT NOT NULL,
    "numeroNombre" TEXT NOT NULL,
    "bloque" "Bloque" NOT NULL,
    "piso" "Piso" NOT NULL,
    "tipoUnidad" "TipoUnidad" NOT NULL,
    "superficie" DOUBLE PRECISION NOT NULL,
    "dormitorios" INTEGER NOT NULL,
    "banos" INTEGER NOT NULL,
    "tieneBalcon" BOOLEAN NOT NULL DEFAULT false,
    "tieneTerraza" BOOLEAN NOT NULL DEFAULT false,
    "tieneParqueo" BOOLEAN NOT NULL DEFAULT false,
    "numeroParqueo" TEXT,
    "tieneBaulera" BOOLEAN NOT NULL DEFAULT false,
    "numeroBaulera" TEXT,
    "estado" "EstadoUnidad" NOT NULL,
    "medidorAgua" TEXT,
    "medidorLuz" TEXT,
    "gasDomiciliario" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Unidad_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Unidad_numeroNombre_key" ON "Unidad"("numeroNombre");

-- CreateIndex
CREATE INDEX "Unidad_bloque_piso_idx" ON "Unidad"("bloque", "piso");

-- CreateIndex
CREATE INDEX "Unidad_tipoUnidad_idx" ON "Unidad"("tipoUnidad");

-- CreateIndex
CREATE INDEX "Unidad_estado_idx" ON "Unidad"("estado");
