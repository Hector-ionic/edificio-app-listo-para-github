"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Expensa } from "@/types/finanzas";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const meses = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export function CalculosTab() {
  const [mes, setMes] = useState(new Date().getMonth() + 1),
    [anio, setAnio] = useState(new Date().getFullYear());
  const query = useQuery<Expensa[]>({
    queryKey: ["calculos-expensas", mes, anio],
    queryFn: async () => {
      const response = await fetch(
        "/api/finanzas/expensas?mes=" + mes + "&anio=" + anio,
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "No se pudieron cargar los cálculos");
      return data;
    },
  });
  return (
    <Card className="mt-6 rounded-2xl border-t-4 border-t-teal-600 shadow-sm">
      <CardHeader>
        <CardTitle>Cálculos mensuales publicados</CardTitle>
        <CardDescription>
          Importes informados a las unidades. La administración atiende el pago
          presencialmente y el residente conserva el comprobante en el
          historial.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <label className="text-sm font-medium">
            Mes
            <select
              className="mt-1 block h-10 rounded-md border bg-background px-3"
              value={mes}
              onChange={(event) => setMes(Number(event.target.value))}
            >
              {meses.map((nombre, index) => (
                <option key={nombre} value={index + 1}>
                  {nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            Año
            <Input
              className="w-28"
              type="number"
              min={2020}
              max={2100}
              value={anio}
              onChange={(event) => setAnio(Number(event.target.value))}
            />
          </label>
        </div>
        {query.isPending ? (
          <p>Cargando cálculos...</p>
        ) : query.error ? (
          <div role="alert">
            <p className="text-destructive">{query.error.message}</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Reintentar
            </Button>
          </div>
        ) : !query.data?.length ? (
          <p className="text-muted-foreground">
            Todavía no se publicó el cálculo de este período. Completa las
            lecturas y los criterios antes de publicarlo.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Unidad</TableHead>
                <TableHead>Consumo de agua</TableHead>
                <TableHead>Agua por consumo (Bs)</TableHead>
                <TableHead>Parte fija de agua (Bs)</TableHead>
                <TableHead>Gastos comunes (Bs)</TableHead>
                <TableHead>Importe orientativo (Bs)</TableHead>
                <TableHead>Comprobantes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {query.data.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="font-semibold">
                    {expense.unidad.numeroNombre}
                  </TableCell>
                  <TableCell>
                    {expense.lecturaAgua?.consumoM3.toLocaleString("es-BO", {
                      maximumFractionDigits: 3,
                    }) ?? "—"}{" "}
                    m³
                  </TableCell>
                  <TableCell>{expense.montoAgua.toFixed(2)}</TableCell>
                  <TableCell>{expense.cargoFijoAgua.toFixed(2)}</TableCell>
                  <TableCell>{expense.montoMantenimiento.toFixed(2)}</TableCell>
                  <TableCell className="font-bold text-teal-800 dark:text-teal-300">
                    {expense.montoTotal.toFixed(2)}
                  </TableCell>
                  <TableCell>
                    {expense.comprobantes.length} documento(s)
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
