"use client";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { clientApi } from "@/lib/client-api";
import {
  DEFAULT_AUTOMATION,
  type AutomationSettings,
} from "@/types/automatizacion";
import { currentPeriod } from "@/lib/automation-policy";
import Link from "next/link";

type Task = {
  id: string;
  tipo: string;
  estado: string;
  intentos: number;
  ultimoError: string | null;
  updatedAt: string;
};
type Dashboard = {
  config: AutomationSettings & { ultimoLatido: string | null };
  tareas: Task[];
  respaldos: {
    id: string;
    createdAt: string;
    bytes: number;
    verificado: boolean;
  }[];
  informes: {
    id: string;
    mes: number;
    anio: number;
    datos: {
      version?: number;
      totalCalculado: number;
      aguaVariable: number;
      cargosFijosAgua: number;
      gastosDistribuidos: number;
      consumoM3: number;
      expensas: number;
      comprobantes: {
        recibidos: number;
        archivados: number;
        pendientesRevision: number;
        requierenCorreccion: number;
      };
    };
  }[];
  borradores: {
    id: string;
    unidad: { numeroNombre: string };
    mes: number;
    anio: number;
    estado: string;
    montoTotal: number | null;
  }[];
  auditoria: { id: string; accion: string; createdAt: string }[];
  integraciones: {
    correo: boolean;
    respaldos: boolean;
    dominio: string | null;
    motorActivo: boolean;
    frecuencia?: "diaria" | "continua";
  };
};
const switches: Partial<Record<keyof AutomationSettings, string>> = {
  activa: "Motor de automatizaciones",
  expensasAutomaticas: "Expensas mensuales",
  recordatoriosLecturas: "Avisos de lecturas pendientes",
  recordatoriosPagos: "Avisos de atención y respaldo documental",
  reservasAutomaticas: "Aprobación automática de reservas",
  avisosReservas: "Recordatorios de reservas",
  avisosVisitas: "Avisos de entrada y salida",
  mantenimientoAutomatico: "Mantenimiento preventivo",
  informesAutomaticos: "Informes mensuales",
  respaldosAutomaticos: "Respaldos diarios",
  correoAutomatico: "Enviar avisos también por correo",
};
const numbers: Partial<
  Record<keyof AutomationSettings, { label: string; min: number; max: number }>
> = {
  diaEmision: { label: "Día del mes para preparar expensas", min: 1, max: 28 },
  diasVencimiento: {
    label: "Días para acudir a administración desde la publicación",
    min: 1,
    max: 60,
  },
  diasAvisoVencimiento: {
    label: "Días de aviso antes de la fecha de atención",
    min: 0,
    max: 30,
  },
  diasEntreRecordatorios: {
    label: "Días entre avisos de comprobante pendiente",
    min: 1,
    max: 30,
  },
  duracionReservaMaxHoras: {
    label: "Duración máxima de aprobación automática (horas)",
    min: 1,
    max: 24,
  },
  umbralConsumoPorcentaje: {
    label: "Aumento de consumo que requiere revisión (%)",
    min: 10,
    max: 500,
  },
};
const taskLabels: Record<string, string> = {
  EXPENSAS: "Preparar y publicar cálculos de expensas",
  RECORDATORIOS: "Enviar recordatorios",
  MANTENIMIENTO: "Programar mantenimiento",
  INFORME: "Generar informe mensual",
  RESPALDO: "Crear respaldo",
  CORREO: "Enviar correo",
};
const draftLabels: Record<string, string> = {
  FALTA_TARIFA: "Falta confirmar importes y respaldo",
  FALTA_LECTURA: "Falta registrar la lectura",
  PENDIENTE_CALCULO: "Pendiente de cálculo mensual",
  EMITIDA: "Cálculo publicado",
};
export function AutomationPanel() {
  const qc = useQueryClient(),
    { toast } = useToast(),
    [draft, setDraft] = useState<AutomationSettings | null>(null);
  const [period, setPeriod] = useState(currentPeriod());
  const query = useQuery({
    queryKey: ["automatizaciones"],
    queryFn: () => clientApi<Dashboard>("/api/automatizaciones"),
    refetchInterval: 15000,
  });
  const action = useMutation({
    mutationFn: ({
      url,
      method = "POST",
      body,
    }: {
      url: string;
      method?: string;
      body?: unknown;
    }) =>
      clientApi(url, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["automatizaciones"] });
      toast({ title: "Operación completada" });
    },
    onError: (e) =>
      toast({
        title: "No se pudo completar",
        description: e.message,
        variant: "destructive",
      }),
  });
  if (query.isPending) return <p>Cargando automatizaciones...</p>;
  if (query.error)
    return (
      <p role="alert" className="text-destructive">
        {query.error.message}
      </p>
    );
  const data = query.data!,
    settings = draft ?? data.config;
  const save = () => {
    const values = Object.fromEntries(
      Object.keys(DEFAULT_AUTOMATION).map((k) => [
        k,
        settings[k as keyof AutomationSettings],
      ]),
    );
    action.mutate(
      { url: "/api/automatizaciones", method: "PUT", body: values },
      { onSuccess: () => setDraft(null) },
    );
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Automatizaciones</h1>
          <p className="text-muted-foreground">
            Reglas, actividad y tareas que necesitan atención.
          </p>
        </div>
        <Button
          disabled={action.isPending}
          onClick={() => action.mutate({ url: "/api/automatizaciones" })}
        >
          Ejecutar pendientes
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [
            "Motor",
            data.integraciones.frecuencia === "diaria"
              ? "Ejecución diaria"
              : data.integraciones.motorActivo
                ? "En funcionamiento"
                : "Sin actividad reciente",
          ],
          [
            "Correo",
            data.integraciones.correo
              ? "Configurado"
              : "Pendiente de configuración",
          ],
          [
            "Respaldos",
            data.integraciones.respaldos
              ? "Cifrado configurado"
              : "Falta configurar la clave",
          ],
        ].map(([title, value]) => (
          <Card key={title}>
            <CardContent className="pt-5">
              <p className="text-sm text-muted-foreground">{title}</p>
              <p className="mt-1 font-semibold">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Reglas de funcionamiento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(switches).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <input
                  type="checkbox"
                  checked={Boolean(settings[key as keyof AutomationSettings])}
                  onChange={(e) =>
                    setDraft({ ...settings, [key]: e.target.checked })
                  }
                />
                <span className="text-sm">{label}</span>
              </label>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(numbers).map(([key, field]) => (
              <label key={key} className="space-y-2 text-sm">
                <span>{field.label}</span>
                <Input
                  type="number"
                  min={field.min}
                  max={field.max}
                  value={Number(settings[key as keyof AutomationSettings])}
                  onChange={(e) =>
                    setDraft({ ...settings, [key]: Number(e.target.value) })
                  }
                />
              </label>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            El cálculo mensual se publica con lecturas completas e importes
            internos respaldados por administración. Los avisos comunican el
            importe orientativo y recuerdan adjuntar el comprobante externo para
            el historial de la unidad.
          </p>
          <Button disabled={action.isPending || !draft} onClick={save}>
            Guardar reglas
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Requisitos pendientes para publicar el cálculo</CardTitle>
        </CardHeader>
        <CardContent>
          {data.borradores.length ? (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.borradores.map((b) => (
                <div key={b.id} className="rounded-lg border p-3">
                  <strong>{b.unidad.numeroNombre}</strong>
                  <p className="text-sm">
                    {b.mes}/{b.anio} ·{" "}
                    {draftLabels[b.estado] ?? "Pendiente de actualizar"}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {b.montoTotal === null
                      ? "El importe estará disponible después de publicar el cálculo mensual"
                      : "Bs " + b.montoTotal.toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">
              No hay borradores pendientes.
            </p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Actividad reciente</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="p-2">Tarea</th>
                  <th>Estado</th>
                  <th>Detalle</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {data.tareas
                  .filter((t) => t.tipo !== "CONCILIACION")
                  .map((t) => (
                    <tr className="border-b" key={t.id}>
                      <td className="p-2">{taskLabels[t.tipo] ?? t.tipo}</td>
                      <td>{t.estado.replaceAll("_", " ")}</td>
                      <td className="max-w-sm p-2 text-muted-foreground">
                        {t.ultimoError ?? "—"}
                      </td>
                      <td>
                        {["ERROR", "PENDIENTE"].includes(t.estado) && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={action.isPending}
                            onClick={() =>
                              action.mutate({
                                url: "/api/automatizaciones/tareas/" + t.id,
                              })
                            }
                          >
                            Reintentar
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            {!data.tareas.length && (
              <p className="py-4 text-muted-foreground">
                El motor aún no ha programado tareas.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informes mensuales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Input
                aria-label="Mes del informe"
                className="w-20"
                type="number"
                min={1}
                max={12}
                value={period.mes}
                onChange={(e) =>
                  setPeriod({ ...period, mes: Number(e.target.value) })
                }
              />
              <Input
                aria-label="Año del informe"
                className="w-28"
                type="number"
                min={2020}
                max={2100}
                value={period.anio}
                onChange={(e) =>
                  setPeriod({ ...period, anio: Number(e.target.value) })
                }
              />
              <Button
                variant="outline"
                disabled={action.isPending}
                onClick={() =>
                  action.mutate({ url: "/api/informes", body: period })
                }
              >
                Generar
              </Button>
            </div>
            {data.informes.map((r) => (
              <div key={r.id} className="rounded-lg border p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <strong>
                    {r.mes}/{r.anio}
                  </strong>
                  <div className="flex flex-wrap gap-3">
                    <a
                      className="font-medium text-primary underline"
                      href={`/api/informes?mes=${r.mes}&anio=${r.anio}&formato=pdf`}
                    >
                      Descargar PDF
                    </a>
                    <a
                      className="text-primary underline"
                      href={
                        "/api/informes?mes=" +
                        r.mes +
                        "&anio=" +
                        r.anio +
                        "&formato=csv"
                      }
                    >
                      Descargar CSV
                    </a>
                  </div>
                </div>
                {r.datos.version === 2 ? (
                  <div className="mt-2 space-y-1 text-sm">
                    <p>
                      Importe calculado: Bs {r.datos.totalCalculado.toFixed(2)}{" "}
                      · {r.datos.expensas} unidades
                    </p>
                    <p className="text-muted-foreground">
                      Agua variable: Bs {r.datos.aguaVariable.toFixed(2)} ·
                      Cargo fijo de agua: Bs{" "}
                      {r.datos.cargosFijosAgua.toFixed(2)}
                    </p>
                    <p className="text-muted-foreground">
                      Gastos comunes distribuidos: Bs{" "}
                      {r.datos.gastosDistribuidos.toFixed(2)} · Consumo:{" "}
                      {r.datos.consumoM3.toFixed(2)} m³
                    </p>
                    <p className="text-muted-foreground">
                      Comprobantes: {r.datos.comprobantes.recibidos} recibidos,{" "}
                      {r.datos.comprobantes.archivados} archivados,{" "}
                      {r.datos.comprobantes.pendientesRevision} por revisar y{" "}
                      {r.datos.comprobantes.requierenCorreccion} por corregir.
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Regenera este informe para consultar el desglose y los
                    comprobantes del alcance actual.
                  </p>
                )}
              </div>
            ))}
            <Link
              href="/dashboard/admin/reportes"
              className="inline-block text-sm font-medium text-primary hover:underline"
            >
              Ver reportes mensuales completos
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Respaldos cifrados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Descarga una copia y guarda la clave de recuperación en un lugar
              seguro. Los respaldos del alojamiento se guardan cifrados en
              almacenamiento privado; las copias locales deben conservarse
              también fuera del equipo.
            </p>
            {data.respaldos.map((b) => (
              <div
                key={b.id}
                className="flex justify-between gap-2 border-b py-2 text-sm"
              >
                <div>
                  {new Date(b.createdAt).toLocaleString()}
                  <p className="text-muted-foreground">
                    {Math.ceil(b.bytes / 1024)} KB ·{" "}
                    {b.verificado ? "Integridad verificada" : "Por verificar"}
                  </p>
                </div>
                <a
                  className="text-primary underline"
                  href={"/api/respaldos/" + b.id}
                >
                  Descargar
                </a>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Registro de cambios</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {data.auditoria.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap justify-between gap-2 border-b py-2 text-sm"
              >
                <span>{e.accion.replaceAll("_", " ")}</span>
                <time className="text-muted-foreground">
                  {new Date(e.createdAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
          {!data.auditoria.length && (
            <p className="text-muted-foreground">
              Aún no hay cambios registrados.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
