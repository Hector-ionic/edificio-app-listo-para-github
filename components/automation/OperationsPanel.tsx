"use client";
import { useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { clientApi, photoData } from "@/lib/client-api";
import { normalizeRole } from "@/lib/roles";
import { todayInBolivia } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

type Incident = {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  prioridad: string;
  estado: string;
  responsableId: string | null;
};
type Detail = Incident & {
  foto: string | null;
  historial: {
    id: string;
    comentario: string;
    estado: string;
    createdAt: string;
  }[];
};
type Plan = {
  id: string;
  equipo: string;
  descripcion: string;
  frecuenciaDias: number;
  proximaFecha: string;
  responsableId: string | null;
  activo: boolean;
};
type Tasks = {
  planes: Plan[];
  tareas: {
    id: string;
    plan: Plan;
    fechaProgramada: string;
    estado: string;
    notas: string | null;
  }[];
};
const selectClass =
  "h-10 rounded-md border border-input bg-background px-3 text-sm w-full";
export function OperationsPanel({
  mode,
}: {
  mode: "admin" | "propietario" | "guardia";
}) {
  const qc = useQueryClient(),
    { toast } = useToast();
  const [detail, setDetail] = useState<Detail | null>(null),
    [comment, setComment] = useState(""),
    [newState, setNewState] = useState(""),
    [assignee, setAssignee] = useState("");
  const [incident, setIncident] = useState({
    titulo: "",
    descripcion: "",
    categoria: "OTRO",
    prioridad: "MEDIA",
    foto: null as string | null,
  });
  const [plan, setPlan] = useState({
    equipo: "",
    descripcion: "",
    frecuenciaDias: 30,
    proximaFecha: todayInBolivia(),
    responsableId: "",
    activo: true,
  });
  const [editing, setEditing] = useState<string | null>(null),
    [notes, setNotes] = useState<Record<string, string>>({});
  const incidents = useQuery({
    queryKey: ["incidencias", mode],
    queryFn: () => clientApi<Incident[]>("/api/incidencias"),
  });
  const maintenance = useQuery({
    queryKey: ["mantenimiento", mode],
    queryFn: () => clientApi<Tasks>("/api/mantenimiento"),
    enabled: mode !== "propietario",
  });
  const users = useQuery({
    queryKey: ["responsables"],
    queryFn: () =>
      clientApi<
        {
          id: string;
          nombres: string;
          apellidos: string;
          activo: boolean;
          rol: { nombre: string };
        }[]
      >("/api/usuarios"),
    enabled: mode === "admin",
  });
  const mutation = useMutation({
    mutationFn: ({
      url,
      method,
      body,
    }: {
      url: string;
      method: string;
      body: unknown;
    }) => clientApi(url, { method, body: JSON.stringify(body) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["incidencias"] });
      void qc.invalidateQueries({ queryKey: ["mantenimiento"] });
      toast({ title: "Guardado" });
    },
    onError: (e) =>
      toast({
        title: "No se pudo guardar",
        description: e.message,
        variant: "destructive",
      }),
  });
  const open = async (id: string) => {
    try {
      const d = await clientApi<Detail>("/api/incidencias/" + id);
      setDetail(d);
      setNewState(d.estado);
      setAssignee(d.responsableId ?? "");
      setComment("");
    } catch (e) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "No se pudo cargar",
        variant: "destructive",
      });
    }
  };
  return (
    <div className="space-y-6 p-6">
      <h1 className="text-3xl font-bold">
        {mode === "propietario"
          ? "Mis incidencias"
          : "Mantenimiento e incidencias"}
      </h1>
      {(incidents.error || maintenance.error) && (
        <p role="alert" className="text-destructive">
          {(incidents.error || maintenance.error)?.message}
        </p>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Reportar un problema</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate(
                { url: "/api/incidencias", method: "POST", body: incident },
                {
                  onSuccess: () =>
                    setIncident({
                      titulo: "",
                      descripcion: "",
                      categoria: "OTRO",
                      prioridad: "MEDIA",
                      foto: null,
                    }),
                },
              );
            }}
          >
            <label className="text-sm space-y-1">
              Título
              <Input
                required
                minLength={3}
                maxLength={150}
                value={incident.titulo}
                onChange={(e) =>
                  setIncident({ ...incident, titulo: e.target.value })
                }
              />
            </label>
            <label className="text-sm space-y-1">
              Categoría
              <select
                className={selectClass}
                value={incident.categoria}
                onChange={(e) =>
                  setIncident({ ...incident, categoria: e.target.value })
                }
              >
                {[
                  "AGUA",
                  "ELECTRICIDAD",
                  "ASCENSOR",
                  "SEGURIDAD",
                  "LIMPIEZA",
                  "OTRO",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="md:col-span-2 text-sm space-y-1">
              Descripción
              <textarea
                className="w-full min-h-24 rounded-md border bg-background p-3"
                required
                minLength={5}
                maxLength={4000}
                value={incident.descripcion}
                onChange={(e) =>
                  setIncident({ ...incident, descripcion: e.target.value })
                }
              />
            </label>
            <label className="text-sm space-y-1">
              Prioridad
              <select
                className={selectClass}
                value={incident.prioridad}
                onChange={(e) =>
                  setIncident({ ...incident, prioridad: e.target.value })
                }
              >
                {["BAJA", "MEDIA", "ALTA"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="text-sm space-y-1">
              Foto opcional (hasta 2 MB)
              <Input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    try {
                      setIncident({ ...incident, foto: await photoData(f) });
                    } catch (error) {
                      toast({
                        title: "Foto inválida",
                        description:
                          error instanceof Error ? error.message : "Error",
                        variant: "destructive",
                      });
                    }
                }}
              />
            </label>
            {incident.foto && (
              <Image
                src={incident.foto}
                alt="Foto adjunta a la incidencia"
                width={400}
                height={250}
                unoptimized
                className="max-h-48 object-contain"
              />
            )}
            <div className="md:col-span-2">
              <Button disabled={mutation.isPending}>Enviar incidencia</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Seguimiento de incidencias</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {incidents.data?.map((i) => (
              <button
                key={i.id}
                onClick={() => void open(i.id)}
                className="rounded-lg border p-4 text-left hover:bg-muted"
              >
                <span className="text-xs text-muted-foreground">
                  {i.categoria} · {i.prioridad}
                </span>
                <h3 className="font-semibold">{i.titulo}</h3>
                <p className="text-sm">{i.estado.replaceAll("_", " ")}</p>
              </button>
            ))}
          </div>
          {!incidents.isPending && !incidents.data?.length && (
            <p className="text-muted-foreground">
              No hay incidencias registradas.
            </p>
          )}
        </CardContent>
      </Card>
      {detail && (
        <Card>
          <CardHeader>
            <div className="flex justify-between">
              <CardTitle>{detail.titulo}</CardTitle>
              <Button variant="ghost" onClick={() => setDetail(null)}>
                Cerrar detalle
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>{detail.descripcion}</p>
            {detail.foto && (
              <Image
                alt="Evidencia de la incidencia"
                src={detail.foto}
                width={700}
                height={420}
                unoptimized
                className="max-h-80 object-contain"
              />
            )}
            <ol className="space-y-2">
              {detail.historial.map((h) => (
                <li className="border-l-2 pl-3 text-sm" key={h.id}>
                  <p className="text-muted-foreground">
                    {new Date(h.createdAt).toLocaleString()} · {h.estado}
                  </p>
                  {h.comentario}
                </li>
              ))}
            </ol>
            <form
              className="grid gap-3 md:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate(
                  {
                    url: "/api/incidencias/" + detail.id,
                    method: "PATCH",
                    body: {
                      comentario: comment,
                      ...(newState !== detail.estado
                        ? { estado: newState }
                        : {}),
                      ...(mode === "admin"
                        ? { responsableId: assignee || null }
                        : {}),
                    },
                  },
                  { onSuccess: () => void open(detail.id) },
                );
              }}
            >
              <label className="text-sm">
                Estado
                <select
                  className={selectClass}
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                >
                  {(mode === "propietario"
                    ? [
                        detail.estado,
                        ...(detail.estado === "RESUELTA" ? ["CERRADA"] : []),
                      ]
                    : ["ABIERTA", "EN_PROCESO", "RESUELTA", "CERRADA"]
                  ).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              {mode === "admin" && (
                <label className="text-sm">
                  Responsable
                  <select
                    className={selectClass}
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                  >
                    <option value="">Sin asignar</option>
                    {users.data
                      ?.filter(
                        (u) =>
                          u.activo &&
                          ["Admin", "Guardia"].includes(
                            normalizeRole(u.rol.nombre) ?? "",
                          ),
                      )
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nombres} {u.apellidos}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              <label className="text-sm md:col-span-2">
                Comentario
                <Input
                  required
                  maxLength={2000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
              </label>
              <div>
                <Button disabled={mutation.isPending}>
                  Guardar seguimiento
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
      {mode === "admin" && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editing ? "Editar plan" : "Programar mantenimiento preventivo"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="grid gap-4 md:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate(
                  {
                    url: "/api/mantenimiento" + (editing ? "/" + editing : ""),
                    method: editing ? "PUT" : "POST",
                    body: {
                      ...plan,
                      responsableId: plan.responsableId || null,
                    },
                  },
                  {
                    onSuccess: () => {
                      setEditing(null);
                      setPlan({
                        equipo: "",
                        descripcion: "",
                        frecuenciaDias: 30,
                        proximaFecha: todayInBolivia(),
                        responsableId: "",
                        activo: true,
                      });
                    },
                  },
                );
              }}
            >
              <label className="text-sm">
                Equipo
                <Input
                  required
                  minLength={2}
                  value={plan.equipo}
                  onChange={(e) => setPlan({ ...plan, equipo: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Trabajo a realizar
                <Input
                  required
                  minLength={2}
                  value={plan.descripcion}
                  onChange={(e) =>
                    setPlan({ ...plan, descripcion: e.target.value })
                  }
                />
              </label>
              <label className="text-sm">
                Repetir cada (días)
                <Input
                  required
                  type="number"
                  min={1}
                  max={730}
                  value={plan.frecuenciaDias}
                  onChange={(e) =>
                    setPlan({ ...plan, frecuenciaDias: Number(e.target.value) })
                  }
                />
              </label>
              <label className="text-sm">
                Próxima revisión
                <Input
                  required
                  type="date"
                  value={plan.proximaFecha}
                  onChange={(e) =>
                    setPlan({ ...plan, proximaFecha: e.target.value })
                  }
                />
              </label>
              <label className="text-sm">
                Responsable
                <select
                  className={selectClass}
                  value={plan.responsableId}
                  onChange={(e) =>
                    setPlan({ ...plan, responsableId: e.target.value })
                  }
                >
                  <option value="">Administración</option>
                  {users.data
                    ?.filter(
                      (u) =>
                        u.activo &&
                        ["Admin", "Guardia"].includes(
                          normalizeRole(u.rol.nombre) ?? "",
                        ),
                    )
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombres} {u.apellidos}
                      </option>
                    ))}
                </select>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={plan.activo}
                  onChange={(e) =>
                    setPlan({ ...plan, activo: e.target.checked })
                  }
                />
                Plan activo
              </label>
              <div>
                <Button disabled={mutation.isPending}>Guardar plan</Button>
                {editing && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setEditing(null)}
                  >
                    Cancelar edición
                  </Button>
                )}
              </div>
            </form>
            <div className="mt-6 space-y-2">
              {maintenance.data?.planes.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-t py-3 gap-3"
                >
                  <div>
                    <strong>{p.equipo}</strong>
                    <p className="text-sm text-muted-foreground">
                      Cada {p.frecuenciaDias} días · Próxima:{" "}
                      {p.proximaFecha.slice(0, 10)} ·{" "}
                      {p.activo ? "Activo" : "Pausado"}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditing(p.id);
                      setPlan({
                        equipo: p.equipo,
                        descripcion: p.descripcion,
                        frecuenciaDias: p.frecuenciaDias,
                        proximaFecha: p.proximaFecha.slice(0, 10),
                        responsableId: p.responsableId ?? "",
                        activo: p.activo,
                      });
                    }}
                  >
                    Editar
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      {mode !== "propietario" && (
        <Card>
          <CardHeader>
            <CardTitle>Trabajos programados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {maintenance.data?.tareas.map((t) => (
              <div key={t.id} className="border rounded-lg p-4 space-y-2">
                <strong>{t.plan.equipo}</strong>
                <p className="text-sm">
                  {t.plan.descripcion} · {t.fechaProgramada.slice(0, 10)} ·{" "}
                  {t.estado}
                </p>
                {t.estado === "PENDIENTE" ? (
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      mutation.mutate({
                        url: "/api/mantenimiento/" + t.id,
                        method: "PATCH",
                        body: { notas: notes[t.id] ?? "" },
                      });
                    }}
                  >
                    <Input
                      aria-label="Resultado del mantenimiento"
                      placeholder="Describe el trabajo realizado"
                      required
                      minLength={3}
                      value={notes[t.id] ?? ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [t.id]: e.target.value })
                      }
                    />
                    <Button disabled={mutation.isPending}>Completar</Button>
                  </form>
                ) : (
                  <p className="text-sm text-muted-foreground">{t.notas}</p>
                )}
              </div>
            ))}
            {!maintenance.isPending && !maintenance.data?.tareas.length && (
              <p className="text-muted-foreground">
                No hay trabajos programados todavía.
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
