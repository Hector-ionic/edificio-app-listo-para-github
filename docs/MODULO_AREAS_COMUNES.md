# Módulo de Áreas Comunes y Reservas 📅

Este módulo permite al Administrador registrar las áreas comunes del edificio (piscina, parrillero, salón de eventos, etc.) y a los Propietarios reservar su uso en fechas y horarios específicos.

## Arquitectura del Módulo

### 1. Gestión de Áreas Comunes (Solo Admin)

**Ruta:** `/dashboard/admin/areas-comunes`  
**API:** `/api/areas-comunes`

El Administrador puede:
- **Crear** un área común especificando: nombre, descripción, capacidad máxima y horario de disponibilidad.
- **Editar** los datos de un área existente.
- **Eliminar** un área que ya no esté en uso.

#### Modelo de Datos (`AreaComun`)
```
AreaComun {
  id          String   @id @default(uuid())
  nombre      String   (Ej: "Piscina", "Parrillero")
  descripcion String?
  capacidad   Int?
  activo      Boolean  @default(true)
}
```

### 2. Sistema de Reservas (Propietarios)

**Ruta:** `/dashboard/propietario/reservas`  
**API:** `/api/reservas`

Los Propietarios pueden:
- Ver la lista de áreas comunes disponibles.
- Solicitar una reserva seleccionando: área, fecha y horario.
- Ver sus reservas activas y pasadas.

#### Modelo de Datos (`Reserva`)
```
Reserva {
  id           String    @id @default(uuid())
  areaComunId  String
  propietarioId String
  fecha        DateTime
  horaInicio   String
  horaFin      String
  estado       String    @default("PENDIENTE")  // PENDIENTE | APROBADA | RECHAZADA
}
```

### 3. Lógica de Validación

Antes de crear una reserva, el backend verifica:
1. **Conflictos de horario:** No se puede reservar un área si ya existe otra reserva aprobada en la misma fecha y rango horario.
2. **Área activa:** Solo se pueden reservar áreas marcadas como `activo: true`.
3. **Propiedad del usuario:** La reserva se vincula automáticamente al propietario autenticado mediante la sesión JWT.

### 4. Flujo Completo

```
Administrador                     Propietario
     |                                 |
     |-- Crea "Piscina" ------------->  |
     |-- Crea "Parrillero" ---------->  |
     |                                  |-- Ve áreas disponibles
     |                                  |-- Solicita reserva (fecha + hora)
     |                                  |-- Sistema valida conflictos
     |                                  |-- Reserva creada ✅
```

## Archivos Principales
| Archivo | Función |
|---------|---------|
| `app/api/areas-comunes/route.ts` | CRUD de áreas comunes (Admin) |
| `app/api/areas-comunes/[id]/route.ts` | Editar/Eliminar área por ID |
| `app/api/reservas/route.ts` | Crear y listar reservas |
| `app/dashboard/admin/areas-comunes/page.tsx` | UI de gestión de áreas |
| `app/dashboard/propietario/reservas/page.tsx` | UI de reservas del propietario |
| `components/areas-comunes/` | Componentes reutilizables (formulario, lista) |
