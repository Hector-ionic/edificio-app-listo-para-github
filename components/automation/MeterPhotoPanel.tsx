"use client";
import { useState } from "react";
import Image from "next/image";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientApi, photoData } from "@/lib/client-api";
import { numericCandidates, currentPeriod } from "@/lib/automation-policy";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { LecturaAgua } from "@/types/finanzas";
type Proposal = {
  id: string;
  unidadId: string;
  mes: number;
  anio: number;
  lectura: number;
  confianza: number;
  motivoRevision: string | null;
  esManual?: boolean;
  foto?: string;
  texto?: string;
};
export function MeterPhotoPanel() {
  const { toast } = useToast(),
    qc = useQueryClient(),
    [period, setPeriod] = useState(currentPeriod());
  const [unit, setUnit] = useState(""),
    [photo, setPhoto] = useState(""),
    [text, setText] = useState(""),
    [value, setValue] = useState(""),
    [confidence, setConfidence] = useState(0),
    [progress, setProgress] = useState<number | null>(null),
    [review, setReview] = useState<Proposal | null>(null);
  const [initialPrevious, setInitialPrevious] = useState("");
  const readings = useQuery({
    queryKey: ["medidores-ocr", review?.mes, review?.anio],
    queryFn: () =>
      clientApi<LecturaAgua[]>(
        "/api/finanzas/lecturas?mes=" + review!.mes + "&anio=" + review!.anio,
      ),
    enabled: Boolean(review),
  });
  const previous = readings.data?.find(
    (item) => item.unidadId === review?.unidadId,
  );
  const units = useQuery({
    queryKey: ["unidades-ocr"],
    queryFn: () =>
      clientApi<
        {
          id: string;
          numeroNombre: string;
          medidorAgua?: string | null;
          tipoUnidad: string;
        }[]
      >("/api/unidades"),
  });
  const proposals = useQuery({
    queryKey: ["propuestas-lectura"],
    queryFn: () => clientApi<Proposal[]>("/api/finanzas/lecturas/propuestas"),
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
      void qc.invalidateQueries({ queryKey: ["propuestas-lectura"] });
      toast({ title: "Lectura procesada" });
      setReview(null);
    },
    onError: (e) =>
      toast({
        title: "Revisa la lectura",
        description: e.message,
        variant: "destructive",
      }),
  });
  const recognize = async () => {
    if (!photo) return;
    setProgress(0);
    let worker:
      | Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>
      | undefined;
    try {
      const { createWorker } = await import("tesseract.js");
      worker = await createWorker("eng", 1, {
        workerPath: "/ocr/worker.min.js",
        corePath: "/ocr",
        langPath: "/ocr",
        logger: (event) => {
          if (event.status === "recognizing text")
            setProgress(Math.round(event.progress * 100));
        },
      });
      await worker.setParameters({ tessedit_char_whitelist: "0123456789.," });
      const result = await worker.recognize(photo);
      setText(result.data.text);
      setConfidence(result.data.confidence);
      const candidates = numericCandidates(result.data.text);
      setValue(candidates.length === 1 ? String(candidates[0]) : "");
      if (!candidates.length)
        toast({
          title: "No se detectaron números",
          description:
            "Prueba una foto más cercana o introduce la lectura visible.",
        });
    } catch (e) {
      toast({
        title: "No se pudo leer la imagen",
        description: e instanceof Error ? e.message : "Revisa la foto",
        variant: "destructive",
      });
    } finally {
      await worker?.terminate();
      setProgress(null);
    }
  };
  const loadReview = async (id: string) => {
    try {
      const p = await clientApi<Proposal>(
        "/api/finanzas/lecturas/propuestas/" + id,
      );
      setReview(p);
      setInitialPrevious("");
      setValue(String(p.lectura));
    } catch (e) {
      toast({
        title: "Error",
        description: e instanceof Error ? e.message : "No se pudo cargar",
        variant: "destructive",
      });
    }
  };
  return (
    <div className="space-y-6 mt-6">
      <Card>
        <CardHeader>
          <CardTitle>Capturar y revisar lecturas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            La imagen se reconoce en este dispositivo. Comprueba los dígitos
            antes de confirmar: una fotografía borrosa puede producir una
            lectura incorrecta. Lee el valor acumulado en m³ del medidor interno
            de la unidad; el consumo mensual es la diferencia entre la lectura
            actual y la anterior. Esta foto no corresponde a la factura general.
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm">
              Unidad
              <select
                className="w-full h-10 border rounded-md bg-background px-2"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              >
                <option value="">Selecciona una unidad</option>
                {units.data
                  ?.filter((u) => u.tipoUnidad !== "AREA_COMUN")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.numeroNombre} · Medidor{" "}
                      {u.medidorAgua || "sin identificar"}
                    </option>
                  ))}
              </select>
            </label>
            <label className="text-sm">
              Mes
              <Input
                type="number"
                min={1}
                max={12}
                value={period.mes}
                onChange={(e) =>
                  setPeriod({ ...period, mes: Number(e.target.value) })
                }
              />
            </label>
            <label className="text-sm">
              Año
              <Input
                type="number"
                min={2020}
                max={2100}
                value={period.anio}
                onChange={(e) =>
                  setPeriod({ ...period, anio: Number(e.target.value) })
                }
              />
            </label>
          </div>
          <Input
            aria-label="Foto del medidor"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            capture="environment"
            disabled={progress !== null}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f)
                try {
                  setPhoto(await photoData(f));
                  setText("");
                  setValue("");
                  setConfidence(0);
                  setReview(null);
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
          {photo && (
            <Image
              src={photo}
              width={700}
              height={400}
              className="max-h-72 object-contain"
              unoptimized
              alt="Medidor para lectura"
            />
          )}
          <Button
            variant="outline"
            onClick={() => void recognize()}
            disabled={!photo || progress !== null}
          >
            {progress === null
              ? "Reconocer números"
              : "Reconociendo: " + progress + "%"}
          </Button>
          {text && (
            <div>
              <p className="text-sm text-muted-foreground">
                Confianza: {confidence.toFixed(0)}%. Números detectados:
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {numericCandidates(text).map((n) => (
                  <Button
                    key={n}
                    size="sm"
                    variant="outline"
                    onClick={() => setValue(String(n))}
                  >
                    {n}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <label className="block text-sm">
            Lectura propuesta (m³)
            <Input
              type="number"
              min={0}
              step="0.001"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
          <Button
            disabled={
              !photo ||
              !unit ||
              value === "" ||
              progress !== null ||
              mutation.isPending
            }
            onClick={() =>
              mutation.mutate(
                {
                  url: "/api/finanzas/lecturas/propuestas",
                  method: "POST",
                  body: {
                    ...period,
                    unidadId: unit,
                    lectura: Number(value),
                    confianza: confidence,
                    texto: text,
                    foto: photo,
                  },
                },
                {
                  onSuccess: () => {
                    setPhoto("");
                    setText("");
                    setValue("");
                  },
                },
              )
            }
          >
            Enviar para revisión
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Lecturas pendientes de confirmar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {proposals.error && (
            <p role="alert" className="text-destructive">
              {proposals.error.message}
            </p>
          )}
          {proposals.data?.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border p-3 flex flex-wrap justify-between gap-3"
            >
              <div>
                <strong>
                  {units.data?.find((u) => u.id === p.unidadId)?.numeroNombre ??
                    "Unidad"}{" "}
                  · {p.mes}/{p.anio} · {p.lectura} m³
                </strong>
                <p className="text-sm text-muted-foreground">
                  {p.motivoRevision}
                </p>
              </div>
              <Button variant="outline" onClick={() => void loadReview(p.id)}>
                {p.esManual ? "Revisar lectura" : "Revisar foto"}
              </Button>
            </div>
          ))}
          {!proposals.isPending && !proposals.data?.length && (
            <p className="text-muted-foreground">
              No hay lecturas pendientes de revisión.
            </p>
          )}
        </CardContent>
      </Card>
      {review && (
        <Card>
          <CardHeader>
            <CardTitle>Confirmar lectura</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {review.foto && (
              <Image
                src={review.foto}
                width={700}
                height={420}
                unoptimized
                className="max-h-80 object-contain"
                alt="Evidencia de la lectura"
              />
            )}
            <p className="text-sm">{review.motivoRevision}</p>
            {readings.isPending ? (
              <p className="text-sm">Consultando lectura anterior...</p>
            ) : readings.error ? (
              <p role="alert" className="text-destructive">
                {readings.error.message}
              </p>
            ) : previous?.faltaLecturaAnterior ? (
              <label className="block text-sm">
                Lectura anterior real (m³)
                <Input
                  type="number"
                  min={0}
                  step="0.001"
                  value={initialPrevious}
                  onChange={(event) => setInitialPrevious(event.target.value)}
                />
                <span className="block mt-1 text-muted-foreground">
                  Primer registro: copia el valor previo. No uses cero si el
                  medidor ya tenía consumo acumulado.
                </span>
              </label>
            ) : (
              <p className="text-sm">
                Lectura anterior registrada: {previous?.lecturaAnterior} m³
              </p>
            )}
            <Input
              aria-label="Lectura confirmada"
              type="number"
              min={0}
              step="0.001"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
            <div className="flex gap-3">
              <Button
                disabled={
                  mutation.isPending ||
                  value === "" ||
                  readings.isPending ||
                  Boolean(readings.error) ||
                  (previous?.faltaLecturaAnterior && initialPrevious === "")
                }
                onClick={() =>
                  mutation.mutate({
                    url: "/api/finanzas/lecturas/propuestas/" + review.id,
                    method: "PATCH",
                    body: {
                      aprobar: true,
                      lectura: Number(value),
                      ...(previous?.faltaLecturaAnterior
                        ? { lecturaAnterior: Number(initialPrevious) }
                        : {}),
                    },
                  })
                }
              >
                Confirmar y guardar lectura
              </Button>
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() =>
                  mutation.mutate({
                    url: "/api/finanzas/lecturas/propuestas/" + review.id,
                    method: "PATCH",
                    body: { aprobar: false },
                  })
                }
              >
                Rechazar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
