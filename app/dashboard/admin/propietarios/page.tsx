import type { Metadata } from "next";
import { PropietariosClient } from "@/components/propietarios/PropietariosClient";
export const metadata: Metadata = { title: "Propietarios" };
export default async function PropietariosPage({
  searchParams,
}: {
  searchParams: Promise<{ accion?: string }>;
}) {
  const action =
    (await searchParams).accion === "registrar" ? "registrar" : "lista";
  return <PropietariosClient key={action} initialAction={action} />;
}
