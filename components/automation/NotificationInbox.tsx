"use client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientApi } from "@/lib/client-api";
import { Button } from "@/components/ui/button";
import { useSession } from "next-auth/react";
import Link from "next/link";
export function NotificationInbox() {
  const { data: session } = useSession(),
    qc = useQueryClient();
  const query = useQuery({
    queryKey: ["notificaciones", session?.user.id],
    queryFn: () =>
      clientApi<{
        items: {
          id: string;
          titulo: string;
          contenido: string;
          enlace: string | null;
          leidaEn: string | null;
          createdAt: string;
        }[];
        noLeidas: number;
      }>("/api/notificaciones"),
  });
  const read = useMutation({
    mutationFn: (id?: string) =>
      clientApi("/api/notificaciones", {
        method: "PATCH",
        body: JSON.stringify({ id }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notificaciones"] }),
  });
  return (
    <div className="p-6 space-y-5">
      <div className="flex flex-wrap gap-3 justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notificaciones</h1>
          <p className="text-muted-foreground">
            {query.data?.noLeidas ?? 0} sin leer
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => read.mutate(undefined)}
          disabled={read.isPending}
        >
          Marcar todas como leídas
        </Button>
      </div>
      {(query.error || read.error) && (
        <p role="alert" className="text-destructive">
          {(query.error || read.error)?.message}
        </p>
      )}
      {query.isPending ? (
        <p>Cargando...</p>
      ) : !query.data?.items.length ? (
        <p>No tienes notificaciones.</p>
      ) : (
        query.data.items.map((n) => (
          <article
            key={n.id}
            className={
              "rounded-xl border p-4 space-y-2 " +
              (!n.leidaEn ? "border-primary/50 bg-primary/5" : "bg-card")
            }
          >
            <div className="flex justify-between gap-3">
              <h2 className="font-semibold">{n.titulo}</h2>
              <span className="text-xs text-muted-foreground">
                {new Date(n.createdAt).toLocaleString()}
              </span>
            </div>
            <p>{n.contenido}</p>
            <div className="flex gap-4 text-sm">
              {n.enlace && (
                <Link
                  href={n.enlace}
                  className="text-primary underline"
                  onClick={() => read.mutate(n.id)}
                >
                  Ver detalle
                </Link>
              )}
              {!n.leidaEn && (
                <button onClick={() => read.mutate(n.id)} className="underline">
                  Marcar como leída
                </button>
              )}
            </div>
          </article>
        ))
      )}
    </div>
  );
}
