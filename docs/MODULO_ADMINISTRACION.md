# Módulo de Administración de Unidades y Usuarios 🏢

Este módulo es de uso exclusivo para el rol `ADMIN`. Está diseñado para inicializar y gestionar el edificio, creando las unidades habitacionales/oficinas y asignando a sus propietarios.

## Flujo Lógico de Creación de Propietarios

1. **Gestión de Unidades (`/dashboard/admin/unidades`)**
   - El administrador primero debe crear las unidades del edificio (Ej. Departamento 1A, Oficina 203).
   - Se guarda el piso, el bloque (si existe) y se deja lista para asignarle un propietario.

2. **Registro de Usuarios y Propietarios (`/api/propietarios`)**
   - Cuando el Administrador registra un nuevo Propietario desde el dashboard, no solo se guarda en la tabla `Propietario`, sino que el sistema **crea automáticamente su cuenta de usuario**.
   
   **La Lógica en el Backend:**
   - Se recibe el nombre, apellido, correo y **Cédula de Identidad (CI)** del propietario.
   - El backend encripta el CI para usarlo como **contraseña por defecto**.
   - Se crea el registro en la tabla `Usuario` asignándole el rol de `PROPIETARIO`.
   - Se crea el registro en la tabla `Propietario` y se vincula (`usuarioId`) al usuario recién creado.
   - Finalmente, se vincula al propietario con la Unidad seleccionada (`unidadId`).

## Ventajas de este Enfoque
- **Automatización:** El administrador no tiene que crear una cuenta de sistema por un lado y un registro de propietario por otro; todo ocurre en una sola transacción segura (Prisma Transactions).
- **Usabilidad:** El propietario no necesita "registrarse". Solo descarga la app/entra a la web, usa su Correo o CI y su CI como contraseña inicial.
- **Relaciones de Prisma:** Al usar `include: { propietario: true }`, cualquier consulta de sesión obtiene inmediatamente los datos del propietario y su unidad.
