# Módulo de Gestión de Unidades

## Descripción
Sistema completo para la gestión de departamentos y áreas comunes del edificio, con funcionalidades CRUD (Crear, Leer, Actualizar, Eliminar).

## Archivos Creados

### 1. Schema de Base de Datos
- **prisma/schema.prisma**: Modelo `Unidad` con enums para Bloque, Piso, TipoUnidad y EstadoUnidad

### 2. Tipos y Validaciones
- **types/unidad.ts**: Tipos TypeScript y schemas de validación Zod con labels en español

### 3. API Routes
- **app/api/unidades/route.ts**: GET (listar) y POST (crear)
- **app/api/unidades/[id]/route.ts**: GET (obtener), PATCH (actualizar), DELETE (eliminar)

### 4. Componentes
- **components/ui/select.tsx**: Componente Select reutilizable
- **components/ui/checkbox.tsx**: Componente Checkbox reutilizable
- **components/unidades/UnidadForm.tsx**: Formulario completo de unidades
- **components/unidades/UnidadList.tsx**: Lista con acciones de editar/eliminar

### 5. Hooks
- **hooks/useUnidades.ts**: Hook personalizado con React Query para operaciones CRUD

### 6. Página Principal
- **app/dashboard/admin/unidades/page.tsx**: Página de gestión integrada con diálogo modal

## Pasos para Inicializar

### 1. Configurar Variables de Entorno
Crea un archivo `.env` en la raíz del proyecto basándose en `.env.example`:

```bash
DATABASE_URL="postgresql://usuario:contraseña@localhost:5432/edificio_db?schema=public"
NEXTAUTH_SECRET="tu-secret-key-aqui"
NEXTAUTH_URL="http://localhost:3000"
```

### 2. Generar Cliente de Prisma
```bash
npx prisma generate
```

### 3. Crear/Migrar Base de Datos
```bash
# Crear migración
npx prisma migrate dev --name init_unidades

# O aplicar cambios sin crear migración (desarrollo)
npx prisma db push
```

### 4. (Opcional) Poblar datos de prueba
```bash
npx prisma studio
```

## Estructura del Modelo

### Campos del Modelo Unidad
- **id**: Generado automáticamente (CUID)
- **numeroNombre**: Número o nombre único de la unidad
- **bloque**: BLOQUE_A o BLOQUE_B
- **piso**: Desde SOTANO hasta TERRAZA
- **tipoUnidad**: DEPARTAMENTO, DUPLEX, ESTUDIO, AREA_COMUN
- **superficie**: Superficie en m²
- **dormitorios**: Cantidad de dormitorios
- **banos**: Cantidad de baños
- **tieneBalcon**: Boolean
- **tieneTerraza**: Boolean
- **tieneParqueo**: Boolean
- **numeroParqueo**: String opcional
- **tieneBaulera**: Boolean
- **numeroBaulera**: String opcional
- **estado**: HABITADO_PROPIETARIO, ALQUILADO, DESOCUPADO
- **medidorAgua**: String opcional
- **medidorLuz**: String opcional
- **gasDomiciliario**: Boolean
- **createdAt**: Fecha de creación
- **updatedAt**: Fecha de actualización

## Uso

### Acceder al Módulo
Navega a: `http://localhost:3000/dashboard/admin/unidades`

### Crear Unidad
1. Click en "Nueva Unidad"
2. Completa el formulario
3. Click en "Crear"

### Editar Unidad
1. Click en el icono de editar (lápiz) en la lista
2. Modifica los campos
3. Click en "Actualizar"

### Eliminar Unidad
1. Click en el icono de eliminar (papelera) en la lista
2. Confirma la eliminación

## API Endpoints

### GET /api/unidades
Obtiene todas las unidades ordenadas por bloque, piso y número.

**Response:**
```json
[
  {
    "id": "cuid...",
    "numeroNombre": "101",
    "bloque": "BLOQUE_A",
    "piso": "PISO_1",
    "tipoUnidad": "DEPARTAMENTO",
    ...
  }
]
```

### POST /api/unidades
Crea una nueva unidad.

**Request Body:**
```json
{
  "numeroNombre": "101",
  "bloque": "BLOQUE_A",
  "piso": "PISO_1",
  "tipoUnidad": "DEPARTAMENTO",
  "superficie": 75.5,
  "dormitorios": 2,
  "banos": 1,
  "tieneBalcon": true,
  "tieneTerraza": false,
  "tieneParqueo": true,
  "numeroParqueo": "A-01",
  "tieneBaulera": true,
  "numeroBaulera": "B-01",
  "estado": "DESOCUPADO",
  "medidorAgua": "12345",
  "medidorLuz": "67890",
  "gasDomiciliario": true
}
```

### GET /api/unidades/[id]
Obtiene una unidad específica por ID.

### PATCH /api/unidades/[id]
Actualiza una unidad existente.

### DELETE /api/unidades/[id]
Elimina una unidad por ID.

## Características

### Validación
- Validación en el cliente con React Hook Form y Zod
- Validación en el servidor con Zod en las API routes
- Mensajes de error en español

### UX/UI
- Formulario organizado en tarjetas por categoría
- Campos condicionales (parqueo/baulera solo si están habilitados)
- Diálogo modal para crear/editar
- Confirmación antes de eliminar
- Estados de carga
- Badges con colores según estado

### Performance
- React Query para caché y sincronización
- Optimistic updates
- Invalidación automática de caché

### Seguridad
- Validación de datos única (número/nombre de unidad)
- Manejo de errores consistente
- Sanitización de inputs

## Próximas Mejoras Sugeridas
- [ ] Agregar filtros y búsqueda en la lista
- [ ] Exportar a Excel/PDF
- [ ] Paginación para grandes cantidades de unidades
- [ ] Historial de cambios
- [ ] Relaciones con residentes y propietarios
- [ ] Integración con módulo de pagos
- [ ] Dashboard con estadísticas de ocupación

## Notas Técnicas
- Next.js 16 con App Router
- TypeScript estricto
- Prisma ORM con PostgreSQL
- TanStack Query (React Query) v5
- Tailwind CSS para estilos
- Componentes UI personalizados basados en shadcn/ui
