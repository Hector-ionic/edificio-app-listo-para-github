"use client";

import { useDashboard } from "@/hooks/useDashboard";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { PieChart, Pie } from "recharts";

const OCCUPATION = {
  HABITADO_PROPIETARIO: {
    label: "Habitadas por propietarios",
    color: "var(--chart-2)",
  },
  ALQUILADO: { label: "Alquiladas", color: "var(--chart-1)" },
  DESOCUPADO: { label: "Desocupadas", color: "var(--chart-3)" },
} as const;

export function DashboardCharts() {
  const { data, isLoading } = useDashboard();

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-pulse">
        <div className="h-[400px] bg-muted/50 rounded-xl" />
        <div className="h-[400px] bg-muted/50 rounded-xl" />
      </div>
    );
  }

  // Format data for occupation chart
  const occupacionData = data.unidadesPorEstado.map((item) => {
    const category = OCCUPATION[item.estado as keyof typeof OCCUPATION];
    return {
      name: category?.label ?? item.estado.replace(/_/g, " "),
      value: item._count.estado,
      color: category?.color ?? "var(--chart-4)",
    };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
      {/* Visitors Chart */}
      <Card className="overflow-hidden rounded-2xl py-0">
        <CardHeader className="border-b border-border/60 bg-secondary/40 py-5">
          <CardTitle className="text-lg">Ingreso de visitantes</CardTitle>
          <CardDescription>
            Visitas registradas en los últimos 7 días
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-6">
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.visitantesPorDia}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--border)"
                />
                <XAxis
                  dataKey="fecha"
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  stroke="var(--muted-foreground)"
                  dy={10}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  fontSize={12}
                  stroke="var(--muted-foreground)"
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    backgroundColor: "var(--card)",
                    color: "var(--foreground)",
                  }}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{
                    color: "var(--muted-foreground)",
                    marginBottom: "4px",
                  }}
                />
                <Bar
                  dataKey="cantidad"
                  name="Visitantes"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                >
                  {data.visitantesPorDia.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill="var(--chart-1)" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Occupation Chart */}
      <Card className="overflow-hidden rounded-2xl py-0">
        <CardHeader className="border-b border-border/60 bg-secondary/40 py-5">
          <CardTitle className="text-lg">
            Ocupación de departamentos y unidades
          </CardTitle>
          <CardDescription>
            Distribución de ocupación en el edificio
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-6">
          <div className="h-[300px] w-full">
            {occupacionData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={occupacionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="var(--background)"
                    strokeWidth={2}
                  >
                    {occupacionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid var(--border)",
                      backgroundColor: "var(--card)",
                      color: "var(--foreground)",
                    }}
                    itemStyle={{ color: "var(--foreground)" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">
                No hay datos de unidades
              </div>
            )}
          </div>
          {occupacionData.length > 0 && (
            <ul
              className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-2"
              aria-label="Detalle de ocupación"
            >
              {occupacionData.map((entry) => (
                <li
                  key={entry.name}
                  className="flex items-center gap-2 text-xs text-muted-foreground"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span>
                    {entry.name}:{" "}
                    <strong className="font-semibold text-foreground">
                      {entry.value}
                    </strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
