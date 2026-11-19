BEGIN;
-- Renombres físicos: se conservan registros, claves y relaciones.
ALTER TABLE "Unidad" RENAME TO "unidades";
ALTER TABLE "Propietario" RENAME TO "propietarios";
ALTER TABLE "PropietarioUnidad" RENAME TO "propietarios_unidades";
ALTER TABLE "Comunicado" RENAME TO "comunicados";
ALTER TABLE "AreaComun" RENAME TO "areas_comunes";
ALTER TABLE "Reserva" RENAME TO "reservas_areas_comunes";
ALTER TABLE "Visitante" RENAME TO "visitas";
ALTER TABLE "Rol" RENAME TO "roles";
ALTER TABLE "Usuario" RENAME TO "usuarios";
ALTER TABLE "PasswordResetToken" RENAME TO "tokens_recuperacion";
ALTER TABLE "LecturaAgua" RENAME TO "lecturas_medidores_agua";
ALTER TABLE "Expensa" RENAME TO "calculos_expensas";
ALTER TABLE "Pago" RENAME TO "pagos_historicos_anteriores";
ALTER TABLE "ConfiguracionFinanciera" RENAME TO "configuracion_expensas";
ALTER TABLE "ConfiguracionAutomatizacion" RENAME TO "configuracion_automatizaciones";
ALTER TABLE "TareaAutomatica" RENAME TO "tareas_automaticas";
ALTER TABLE "Notificacion" RENAME TO "notificaciones";
ALTER TABLE "BorradorExpensa" RENAME TO "borradores_expensas";
ALTER TABLE "PlanMantenimiento" RENAME TO "planes_mantenimiento";
ALTER TABLE "TareaMantenimiento" RENAME TO "tareas_mantenimiento";
ALTER TABLE "Incidencia" RENAME TO "incidencias";
ALTER TABLE "HistorialIncidencia" RENAME TO "historial_incidencias";
ALTER TABLE "MovimientoBancario" RENAME TO "movimientos_bancarios_historicos";
ALTER TABLE "InformeMensual" RENAME TO "reportes_mensuales";
ALTER TABLE "Respaldo" RENAME TO "respaldos";
ALTER TABLE "LecturaPropuesta" RENAME TO "lecturas_propuestas";
ALTER TABLE "EventoAuditoria" RENAME TO "auditoria_eventos";

DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"unidades"'::regclass AND conname LIKE 'Unidad_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'unidades', r.conname, 'unidades' || substring(r.conname FROM 7));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='unidades' AND indexname LIKE 'Unidad_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'unidades' || substring(r.indexname FROM 7));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"propietarios"'::regclass AND conname LIKE 'Propietario_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'propietarios', r.conname, 'propietarios' || substring(r.conname FROM 12));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='propietarios' AND indexname LIKE 'Propietario_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'propietarios' || substring(r.indexname FROM 12));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"propietarios_unidades"'::regclass AND conname LIKE 'PropietarioUnidad_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'propietarios_unidades', r.conname, 'propietarios_unidades' || substring(r.conname FROM 18));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='propietarios_unidades' AND indexname LIKE 'PropietarioUnidad_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'propietarios_unidades' || substring(r.indexname FROM 18));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"comunicados"'::regclass AND conname LIKE 'Comunicado_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'comunicados', r.conname, 'comunicados' || substring(r.conname FROM 11));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='comunicados' AND indexname LIKE 'Comunicado_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'comunicados' || substring(r.indexname FROM 11));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"areas_comunes"'::regclass AND conname LIKE 'AreaComun_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'areas_comunes', r.conname, 'areas_comunes' || substring(r.conname FROM 10));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='areas_comunes' AND indexname LIKE 'AreaComun_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'areas_comunes' || substring(r.indexname FROM 10));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"reservas_areas_comunes"'::regclass AND conname LIKE 'Reserva_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'reservas_areas_comunes', r.conname, 'reservas_areas_comunes' || substring(r.conname FROM 8));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='reservas_areas_comunes' AND indexname LIKE 'Reserva_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'reservas_areas_comunes' || substring(r.indexname FROM 8));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"visitas"'::regclass AND conname LIKE 'Visitante_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'visitas', r.conname, 'visitas' || substring(r.conname FROM 10));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='visitas' AND indexname LIKE 'Visitante_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'visitas' || substring(r.indexname FROM 10));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"roles"'::regclass AND conname LIKE 'Rol_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'roles', r.conname, 'roles' || substring(r.conname FROM 4));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='roles' AND indexname LIKE 'Rol_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'roles' || substring(r.indexname FROM 4));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"usuarios"'::regclass AND conname LIKE 'Usuario_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'usuarios', r.conname, 'usuarios' || substring(r.conname FROM 8));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='usuarios' AND indexname LIKE 'Usuario_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'usuarios' || substring(r.indexname FROM 8));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"tokens_recuperacion"'::regclass AND conname LIKE 'PasswordResetToken_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'tokens_recuperacion', r.conname, 'tokens_recuperacion' || substring(r.conname FROM 19));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='tokens_recuperacion' AND indexname LIKE 'PasswordResetToken_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'tokens_recuperacion' || substring(r.indexname FROM 19));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"lecturas_medidores_agua"'::regclass AND conname LIKE 'LecturaAgua_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'lecturas_medidores_agua', r.conname, 'lecturas_medidores_agua' || substring(r.conname FROM 12));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='lecturas_medidores_agua' AND indexname LIKE 'LecturaAgua_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'lecturas_medidores_agua' || substring(r.indexname FROM 12));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"calculos_expensas"'::regclass AND conname LIKE 'Expensa_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'calculos_expensas', r.conname, 'calculos_expensas' || substring(r.conname FROM 8));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='calculos_expensas' AND indexname LIKE 'Expensa_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'calculos_expensas' || substring(r.indexname FROM 8));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"pagos_historicos_anteriores"'::regclass AND conname LIKE 'Pago_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'pagos_historicos_anteriores', r.conname, 'pagos_historicos_anteriores' || substring(r.conname FROM 5));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='pagos_historicos_anteriores' AND indexname LIKE 'Pago_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'pagos_historicos_anteriores' || substring(r.indexname FROM 5));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"configuracion_expensas"'::regclass AND conname LIKE 'ConfiguracionFinanciera_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'configuracion_expensas', r.conname, 'configuracion_expensas' || substring(r.conname FROM 24));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='configuracion_expensas' AND indexname LIKE 'ConfiguracionFinanciera_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'configuracion_expensas' || substring(r.indexname FROM 24));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"configuracion_automatizaciones"'::regclass AND conname LIKE 'ConfiguracionAutomatizacion_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'configuracion_automatizaciones', r.conname, 'configuracion_automatizaciones' || substring(r.conname FROM 28));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='configuracion_automatizaciones' AND indexname LIKE 'ConfiguracionAutomatizacion_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'configuracion_automatizaciones' || substring(r.indexname FROM 28));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"tareas_automaticas"'::regclass AND conname LIKE 'TareaAutomatica_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'tareas_automaticas', r.conname, 'tareas_automaticas' || substring(r.conname FROM 16));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='tareas_automaticas' AND indexname LIKE 'TareaAutomatica_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'tareas_automaticas' || substring(r.indexname FROM 16));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"notificaciones"'::regclass AND conname LIKE 'Notificacion_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'notificaciones', r.conname, 'notificaciones' || substring(r.conname FROM 13));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='notificaciones' AND indexname LIKE 'Notificacion_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'notificaciones' || substring(r.indexname FROM 13));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"borradores_expensas"'::regclass AND conname LIKE 'BorradorExpensa_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'borradores_expensas', r.conname, 'borradores_expensas' || substring(r.conname FROM 16));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='borradores_expensas' AND indexname LIKE 'BorradorExpensa_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'borradores_expensas' || substring(r.indexname FROM 16));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"planes_mantenimiento"'::regclass AND conname LIKE 'PlanMantenimiento_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'planes_mantenimiento', r.conname, 'planes_mantenimiento' || substring(r.conname FROM 18));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='planes_mantenimiento' AND indexname LIKE 'PlanMantenimiento_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'planes_mantenimiento' || substring(r.indexname FROM 18));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"tareas_mantenimiento"'::regclass AND conname LIKE 'TareaMantenimiento_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'tareas_mantenimiento', r.conname, 'tareas_mantenimiento' || substring(r.conname FROM 19));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='tareas_mantenimiento' AND indexname LIKE 'TareaMantenimiento_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'tareas_mantenimiento' || substring(r.indexname FROM 19));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"incidencias"'::regclass AND conname LIKE 'Incidencia_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'incidencias', r.conname, 'incidencias' || substring(r.conname FROM 11));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='incidencias' AND indexname LIKE 'Incidencia_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'incidencias' || substring(r.indexname FROM 11));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"historial_incidencias"'::regclass AND conname LIKE 'HistorialIncidencia_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'historial_incidencias', r.conname, 'historial_incidencias' || substring(r.conname FROM 20));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='historial_incidencias' AND indexname LIKE 'HistorialIncidencia_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'historial_incidencias' || substring(r.indexname FROM 20));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"movimientos_bancarios_historicos"'::regclass AND conname LIKE 'MovimientoBancario_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'movimientos_bancarios_historicos', r.conname, 'movimientos_bancarios_historicos' || substring(r.conname FROM 19));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='movimientos_bancarios_historicos' AND indexname LIKE 'MovimientoBancario_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'movimientos_bancarios_historicos' || substring(r.indexname FROM 19));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"reportes_mensuales"'::regclass AND conname LIKE 'InformeMensual_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'reportes_mensuales', r.conname, 'reportes_mensuales' || substring(r.conname FROM 15));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='reportes_mensuales' AND indexname LIKE 'InformeMensual_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'reportes_mensuales' || substring(r.indexname FROM 15));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"respaldos"'::regclass AND conname LIKE 'Respaldo_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'respaldos', r.conname, 'respaldos' || substring(r.conname FROM 9));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='respaldos' AND indexname LIKE 'Respaldo_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'respaldos' || substring(r.indexname FROM 9));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"lecturas_propuestas"'::regclass AND conname LIKE 'LecturaPropuesta_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'lecturas_propuestas', r.conname, 'lecturas_propuestas' || substring(r.conname FROM 17));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='lecturas_propuestas' AND indexname LIKE 'LecturaPropuesta_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'lecturas_propuestas' || substring(r.indexname FROM 17));
 END LOOP;
 END $$;
DO $$ DECLARE r record; BEGIN
 FOR r IN SELECT conname FROM pg_constraint WHERE conrelid='"auditoria_eventos"'::regclass AND conname LIKE 'EventoAuditoria_%' LOOP
 EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', 'auditoria_eventos', r.conname, 'auditoria_eventos' || substring(r.conname FROM 16));
 END LOOP;
 FOR r IN SELECT indexname FROM pg_indexes WHERE schemaname=current_schema() AND tablename='auditoria_eventos' AND indexname LIKE 'EventoAuditoria_%' LOOP
 EXECUTE format('ALTER INDEX %I RENAME TO %I', r.indexname, 'auditoria_eventos' || substring(r.indexname FROM 16));
 END LOOP;
 END $$;

-- CreateEnum
CREATE TYPE "EnumResponsableExpensas" AS ENUM ('PROPIETARIO', 'INQUILINO', 'COMPARTIDO');

-- CreateEnum
CREATE TYPE "EnumCategoriaGastoComun" AS ENUM ('ENERGIA_COMUN', 'ALUMBRADO_PUBLICO', 'ASCENSOR', 'LIMPIEZA', 'SEGURIDAD', 'MANTENIMIENTO', 'AGUA_COMUN', 'OTROS');

-- AlterTable
ALTER TABLE "unidades" ADD COLUMN     "coeficienteExpensas" DOUBLE PRECISION NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "reservas_areas_comunes" ADD COLUMN     "alquilerId" TEXT,
ADD COLUMN     "usuarioId" TEXT;

-- AlterTable
ALTER TABLE "visitas" ADD COLUMN     "alquilerId" TEXT,
ADD COLUMN     "usuarioId" TEXT;

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "inquilinoId" TEXT;

-- AlterTable
ALTER TABLE "calculos_expensas" ADD COLUMN     "cargoFijoAgua" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "desglose" JSONB,
ADD COLUMN     "tarifaAguaM3" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "configuracion_expensas" ADD COLUMN     "cargoFijoAgua" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "fechaAprobacion" TIMESTAMP(3),
ADD COLUMN     "fuenteTarifa" TEXT,
ADD COLUMN     "tarifaConfirmada" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "tarifaAguaM3" SET DEFAULT 0,
ALTER COLUMN "montoExpensaBase" SET DEFAULT 0;

-- CreateTable
CREATE TABLE "inquilinos" (
    "id" TEXT NOT NULL,
    "nombres" TEXT NOT NULL,
    "apellidos" TEXT NOT NULL,
    "documentoIdentidad" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "email" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquilinos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alquileres" (
    "id" TEXT NOT NULL,
    "unidadId" TEXT NOT NULL,
    "inquilinoId" TEXT NOT NULL,
    "fechaInicio" TIMESTAMP(3) NOT NULL,
    "fechaFin" TIMESTAMP(3),
    "cantidadHabitantes" INTEGER NOT NULL DEFAULT 1,
    "responsableExpensas" "EnumResponsableExpensas" NOT NULL,
    "acuerdoExpensas" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alquileres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comprobantes_expensas" (
    "id" TEXT NOT NULL,
    "expensaId" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "archivoNombre" TEXT NOT NULL,
    "archivoTipo" TEXT NOT NULL,
    "archivoDatos" TEXT NOT NULL,
    "archivoSha256" TEXT NOT NULL,
    "referencia" TEXT,
    "observacion" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE_REVISION',
    "notaRevision" TEXT,
    "revisadoPor" TEXT,
    "revisadoEn" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comprobantes_expensas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gastos_comunes" (
    "id" TEXT NOT NULL,
    "mes" INTEGER NOT NULL,
    "anio" INTEGER NOT NULL,
    "categoria" "EnumCategoriaGastoComun" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "monto" DOUBLE PRECISION NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "referencia" TEXT,
    "aprobado" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gastos_comunes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_documentoIdentidad_key" ON "inquilinos"("documentoIdentidad");

-- CreateIndex
CREATE UNIQUE INDEX "inquilinos_email_key" ON "inquilinos"("email");

-- CreateIndex
CREATE INDEX "inquilinos_apellidos_idx" ON "inquilinos"("apellidos");

-- CreateIndex
CREATE INDEX "alquileres_unidadId_fechaInicio_fechaFin_idx" ON "alquileres"("unidadId", "fechaInicio", "fechaFin");

-- CreateIndex
CREATE INDEX "alquileres_inquilinoId_fechaInicio_fechaFin_idx" ON "alquileres"("inquilinoId", "fechaInicio", "fechaFin");

-- CreateIndex
CREATE INDEX "comprobantes_expensas_expensaId_createdAt_idx" ON "comprobantes_expensas"("expensaId", "createdAt");

-- CreateIndex
CREATE INDEX "comprobantes_expensas_usuarioId_createdAt_idx" ON "comprobantes_expensas"("usuarioId", "createdAt");

-- CreateIndex
CREATE INDEX "comprobantes_expensas_estado_idx" ON "comprobantes_expensas"("estado");

-- CreateIndex
CREATE INDEX "gastos_comunes_mes_anio_aprobado_idx" ON "gastos_comunes"("mes", "anio", "aprobado");

-- CreateIndex
CREATE INDEX "reservas_areas_comunes_alquilerId_idx" ON "reservas_areas_comunes"("alquilerId");

-- CreateIndex
CREATE INDEX "visitas_alquilerId_idx" ON "visitas"("alquilerId");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_inquilinoId_key" ON "usuarios"("inquilinoId");

-- AddForeignKey
ALTER TABLE "reservas_areas_comunes" ADD CONSTRAINT "reservas_areas_comunes_alquilerId_fkey" FOREIGN KEY ("alquilerId") REFERENCES "alquileres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visitas" ADD CONSTRAINT "visitas_alquilerId_fkey" FOREIGN KEY ("alquilerId") REFERENCES "alquileres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_inquilinoId_fkey" FOREIGN KEY ("inquilinoId") REFERENCES "inquilinos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_unidadId_fkey" FOREIGN KEY ("unidadId") REFERENCES "unidades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_inquilinoId_fkey" FOREIGN KEY ("inquilinoId") REFERENCES "inquilinos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobantes_expensas" ADD CONSTRAINT "comprobantes_expensas_expensaId_fkey" FOREIGN KEY ("expensaId") REFERENCES "calculos_expensas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comprobantes_expensas" ADD CONSTRAINT "comprobantes_expensas_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Las tarifas anteriores quedan pendientes de confirmación de la administración.
UPDATE "configuracion_expensas" SET "tarifaConfirmada"=false;
ALTER TABLE "gastos_comunes" ADD CONSTRAINT "gastos_comunes_periodo_monto_check" CHECK ("mes" BETWEEN 1 AND 12 AND "anio" BETWEEN 2000 AND 2200 AND "monto">=0);
ALTER TABLE "unidades" ADD CONSTRAINT "unidades_coeficiente_expensas_check" CHECK ("coeficienteExpensas">0);
ALTER TABLE "alquileres" ADD CONSTRAINT "alquileres_fechas_check" CHECK ("fechaFin" IS NULL OR "fechaFin">"fechaInicio");

CREATE UNIQUE INDEX "comprobantes_expensas_expensaId_archivoSha256_key" ON "comprobantes_expensas"("expensaId","archivoSha256");

COMMIT;
