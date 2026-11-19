import type { Metadata } from "next";
import { AlquileresPropietario } from "@/components/inquilinos/AlquileresPropietario";
export const metadata: Metadata = { title: "Alquileres e inquilinos" };
export default function Page() {
  return <AlquileresPropietario />;
}
