-- AlterTable
ALTER TABLE "Visitante" ADD COLUMN     "horaDesde" TEXT NOT NULL DEFAULT '00:00',
ADD COLUMN     "horaHasta" TEXT NOT NULL DEFAULT '23:59';

-- CreateTable
CREATE TABLE "ConfiguracionAutomatizacion" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "activa" BOOLEAN NOT NULL DEFAULT true,
    "expensasAutomaticas" BOOLEAN NOT NULL DEFAULT true,
    "diaEmision" INTEGER NOT NULL DEFAULT 1,
    "diasVencimiento" INTEGER NOT NULL DEFAULT 10,
    "recordatoriosLecturas" BOOLEAN NOT NULL DEFAULT true,
    "recordatoriosPagos" BOOLEAN NOT NULL DEFAULT true,
    "diasAvisoVencimiento" INTEGER NOT NULL DEFAULT 3,
    "diasEntreRecordatorios" INTEGER NOT NULL DEFAULT 7,
    "reservasAutomaticas" BOOLEAN NOT NULL DEFAULT true,
    "duracionReservaMaxHoras" INTEGER NOT NULL DEFAULT 4,
    "avisosReservas" BOOLEAN NOT NULL DEFAULT true,
    "avisosVisitas" BOOLEAN NOT NULL DEFAULT true,
    "mantenimientoAutomatico" BOOLEAN NOT NULL DEFAULT true,
    "informesAutomaticos" BOOLEAN NOT NULL DEFAULT true,
    "respaldosAutomaticos" BOOLEAN NOT NULL DEFAULT true,
    "correoAutomatico" BOOLEAN NOT NULL DEFAULT false,
    "umbralConsumoPorcentaje" INTEGER NOT NULL DEFAULT 50,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ultimoLatido" TIMESTAMP(3),

    CONSTRAINT "ConfiguracionAutomatizacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TareaAutomatica" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "datos" JSONB NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "intentos" INTEGER NOT NULL DEFAULT 0,
    "ejecutarEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseToken" TEXT,
    "leaseHasta" TIMESTAMP(3),
    "ultimoError" TEXT,
    "resultado" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "terminadaEn" TIMESTAMP(3),

    CONSTRAINT "TareaAutomatica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notificacion" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "contenido" TEXT NOT NULL,
    "enlace" TEXT,
    "leidaEn" TIMESTAMP(3),
    "correoEnviadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notificacion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BorradorExpensa" (
    "id" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "montoAgua" DOUBLE PRECISION,
    "montoBase" DOUBLE PRECISION NOT NULL,
    "montoTotal" DOUBLE PRECISION,
    "estado" TEXT NOT NULL DEFAULT 'FALTA_LECTURA',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BorradorExpensa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanMantenimiento" (
    "id" TEXT NOT NULL,
    "equipo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "frecuenciaDias" INTEGER NOT NULL,
    "proximaFecha" TIMESTAMP(3) NOT NULL,
    "responsableId" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanMantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TareaMantenimiento" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "fechaProgramada" TIMESTAMP(3) NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "notas" TEXT,
    "completadaEn" TIMESTAMP(3),
    "completadaPor" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TareaMantenimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incidencia" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "prioridad" TEXT NOT NULL DEFAULT 'MEDIA',
    "estado" TEXT NOT NULL DEFAULT 'ABIERTA',
    "usuarioId" TEXT NOT NULL,
    "responsableId" TEXT,
    "foto" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Incidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistorialIncidencia" (
    "id" TEXT NOT NULL,
    "incidenciaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "comentario" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistorialIncidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimientoBancario" (
    "id" TEXT NOT NULL,
    "origen" TEXT NOT NULL,
    "externoId" TEXT NOT NULL,
    "referencia" TEXT NOT NULL,
    "monto" DOUBLE PRECISION NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'BOB',
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "pagoId" TEXT,
    "detalle" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MovimientoBancario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InformeMensual" (
    "id" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "datos" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InformeMensual_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Respaldo" (
    "id" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "archivo" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "tablas" INTEGER NOT NULL,
    "verificado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Respaldo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LecturaPropuesta" (
    "id" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "lectura" DOUBLE PRECISION NOT NULL,
    "confianza" DOUBLE PRECISION NOT NULL,
    "texto" TEXT NOT NULL,
    "foto" TEXT NOT NULL,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "motivoRevision" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LecturaPropuesta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EventoAuditoria" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "accion" TEXT NOT NULL,
    "entidadId" TEXT,
    "detalle" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventoAuditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TareaAutomatica_clave_key" ON "TareaAutomatica"("clave");

-- CreateIndex
CREATE INDEX "TareaAutomatica_estado_ejecutarEn_idx" ON "TareaAutomatica"("estado", "ejecutarEn");

-- CreateIndex
CREATE UNIQUE INDEX "Notificacion_clave_key" ON "Notificacion"("clave");

-- CreateIndex
CREATE INDEX "Notificacion_usuarioId_createdAt_idx" ON "Notificacion"("usuarioId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "BorradorExpensa_unidadId_mes_anio_key" ON "BorradorExpensa"("unidadId", "mes", "anio");

-- CreateIndex
CREATE UNIQUE INDEX "TareaMantenimiento_planId_fechaProgramada_key" ON "TareaMantenimiento"("planId", "fechaProgramada");

-- CreateIndex
CREATE INDEX "Incidencia_usuarioId_estado_idx" ON "Incidencia"("usuarioId", "estado");

-- CreateIndex
CREATE INDEX "Incidencia_responsableId_estado_idx" ON "Incidencia"("responsableId", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "MovimientoBancario_pagoId_key" ON "MovimientoBancario"("pagoId");

-- CreateIndex
CREATE INDEX "MovimientoBancario_estado_referencia_idx" ON "MovimientoBancario"("estado", "referencia");

-- CreateIndex
CREATE UNIQUE INDEX "MovimientoBancario_origen_externoId_key" ON "MovimientoBancario"("origen", "externoId");

-- CreateIndex
CREATE UNIQUE INDEX "InformeMensual_mes_anio_key" ON "InformeMensual"("mes", "anio");

-- CreateIndex
CREATE UNIQUE INDEX "Respaldo_clave_key" ON "Respaldo"("clave");

-- CreateIndex
CREATE INDEX "LecturaPropuesta_unidadId_mes_anio_idx" ON "LecturaPropuesta"("unidadId", "mes", "anio");

-- CreateIndex
CREATE INDEX "EventoAuditoria_createdAt_idx" ON "EventoAuditoria"("createdAt");

-- AddForeignKey
ALTER TABLE "Notificacion" ADD CONSTRAINT "Notificacion_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BorradorExpensa" ADD CONSTRAINT "BorradorExpensa_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "Unidad"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TareaMantenimiento" ADD CONSTRAINT "TareaMantenimiento_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PlanMantenimiento"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistorialIncidencia" ADD CONSTRAINT "HistorialIncidencia_incidenciaId_fkey" FOREIGN KEY ("incidenciaId") REFERENCES "Incidencia"("id") ON DELETE CASCADE ON UPDATE CASCADE;
