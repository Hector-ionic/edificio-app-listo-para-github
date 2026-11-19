import { ApiError } from "@/lib/api";

// También bloquea llamadas internas y tareas antiguas: ninguna coincidencia documental crea o valida dinero.
export async function reconcileMovement(
  _id: string,
  _actorId: string | null = null,
  _pagoId?: string,
): Promise<{ estado: string; pagoId?: string }> {
  void [_id, _actorId, _pagoId];
  throw new ApiError(
    410,
    "La conciliación bancaria no forma parte del sistema. No se procesan pagos.",
  );
}
export async function importBankMovements(
  _body: unknown,
  _actorId: string | null,
): Promise<{ importados: number; duplicados: number; conciliados: number }> {
  void [_body, _actorId];
  throw new ApiError(
    410,
    "La importación bancaria no forma parte del sistema. Adjunta comprobantes en el historial documental.",
  );
}
