"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { ComprobanteExpensa } from "@/types/finanzas";

export const receiptState = (state: string) =>
  ({
    PENDIENTE_REVISION: "Pendiente de revisión",
    ARCHIVADO: "Archivado",
    REQUIERE_CORRECCION: "Requiere corrección",
  })[state] || state;
export function ComprobantesTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<ComprobanteExpensa[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState("TODOS"),
    [notes, setNotes] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/finanzas/comprobantes");
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "No se pudieron cargar los documentos");
      setItems(data);
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar los documentos",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function review(
    id: string,
    estado: "ARCHIVADO" | "REQUIERE_CORRECCION",
  ) {
    setBusy(id);
    try {
      const response = await fetch("/api/finanzas/comprobantes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, estado, notaRevision: notes[id] || "" }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.details?.[0]?.message ||
            data.error ||
            "No se pudo guardar la revisión",
        );
      toast({
        title: "Revisión documental guardada",
        description: "El comprobante permanece en el historial de la unidad.",
      });
      await load();
    } catch (error) {
      toast({
        title: "Revisa el documento",
        description:
          error instanceof Error ? error.message : "No se pudo guardar",
        variant: "destructive",
      });
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card className="mt-6 rounded-2xl border-t-4 border-t-amber-500 shadow-sm">
      <CardHeader>
        <CardTitle>Comprobantes e historial documental</CardTitle>
        <CardDescription>
          Documentos de operaciones realizadas fuera del sistema con
          administración. La revisión verifica el respaldo adjunto y lo archiva;
          no recibe dinero ni modifica el cálculo mensual.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="block text-sm font-medium">
          Estado del documento
          <select
            className="ml-3 rounded-md border bg-background px-3 py-2"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="TODOS">Todos los documentos</option>
            <option value="PENDIENTE_REVISION">Pendientes de revisión</option>
            <option value="ARCHIVADO">Archivados</option>
            <option value="REQUIERE_CORRECCION">Requieren corrección</option>
          </select>
        </label>
        {loading ? (
          <p>Cargando comprobantes...</p>
        ) : error ? (
          <div role="alert">
            <p className="text-destructive">{error}</p>
            <Button variant="outline" onClick={load}>
              Reintentar
            </Button>
          </div>
        ) : !items.filter(
            (item) => filter === "TODOS" || item.estado === filter,
          ).length ? (
          <p className="text-muted-foreground">
            No hay documentos con este estado.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha de registro</TableHead>
                <TableHead>Unidad y período</TableHead>
                <TableHead>Presentado por</TableHead>
                <TableHead>Documento y referencia</TableHead>
                <TableHead>Revisión documental</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items
                .filter((item) => filter === "TODOS" || item.estado === filter)
                .map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      {new Date(item.createdAt).toLocaleDateString("es-BO")}
                    </TableCell>
                    <TableCell className="font-semibold">
                      {item.expensa?.unidad.numeroNombre}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {item.expensa?.mes}/{item.expensa?.anio}
                      </span>
                    </TableCell>
                    <TableCell>
                      {item.usuario?.nombres} {item.usuario?.apellidos}
                    </TableCell>
                    <TableCell className="max-w-64">
                      <a
                        className="font-medium text-primary underline underline-offset-4 break-all"
                        href={
                          "/api/finanzas/comprobantes/" + item.id + "/archivo"
                        }
                      >
                        {item.archivoNombre}
                      </a>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.referencia || "Sin referencia escrita"}
                      </p>
                      {item.observacion && (
                        <p className="mt-1 text-sm">{item.observacion}</p>
                      )}
                    </TableCell>
                    <TableCell className="min-w-72">
                      <Badge
                        variant={
                          item.estado === "REQUIERE_CORRECCION"
                            ? "destructive"
                            : item.estado === "ARCHIVADO"
                              ? "default"
                              : "secondary"
                        }
                      >
                        {receiptState(item.estado)}
                      </Badge>
                      {item.notaRevision && (
                        <p className="mt-2 text-xs">{item.notaRevision}</p>
                      )}
                      <Input
                        className="mt-2"
                        aria-label={"Nota de revisión de " + item.archivoNombre}
                        maxLength={1000}
                        placeholder="Observación de la revisión"
                        value={notes[item.id] ?? ""}
                        onChange={(event) =>
                          setNotes({ ...notes, [item.id]: event.target.value })
                        }
                      />
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          disabled={busy !== null}
                          onClick={() => void review(item.id, "ARCHIVADO")}
                        >
                          Archivar documento
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy !== null}
                          onClick={() =>
                            void review(item.id, "REQUIERE_CORRECCION")
                          }
                        >
                          Pedir corrección
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
