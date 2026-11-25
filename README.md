# Habinexo — Control de expensas y gestión residencial

Sistema web integral para la administración de edificios y condominios. Desarrollado con **Next.js 16**, **Prisma ORM**, **PostgreSQL** y **NextAuth.js**.

Habinexo calcula importes orientativos de expensas y conserva comprobantes de pagos realizados fuera del sistema.

---

## 🚀 Tecnologías

| Tecnología               | Uso                          |
| ------------------------ | ---------------------------- |
| Next.js 16 (App Router)  | Framework full-stack React   |
| Prisma ORM               | Acceso a base de datos       |
| PostgreSQL               | Base de datos relacional     |
| NextAuth.js v5           | Autenticación y sesiones JWT |
| Bcrypt.js                | Hash de contraseñas          |
| @yudiel/react-qr-scanner | Escáner QR con cámara web    |
| Lucide React             | Iconografía                  |
| shadcn/ui                | Componentes de interfaz      |

---

## 📦 Módulos del Sistema

| Módulo                  | Documentación                             | Descripción                                                                                                  |
| ----------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Autenticación           | [Ver docs](docs/MODULO_AUTENTICACION.md)  | Login por Email o CI, roles, JWT, permisos de API y protección de rutas                                      |
| Administración          | [Ver docs](docs/MODULO_ADMINISTRACION.md) | CRUD de unidades, propietarios, creación automática de cuentas                                               |
| Unidades                | [Ver docs](docs/MODULO_UNIDADES.md)       | Gestión de departamentos y oficinas del edificio                                                             |
| Áreas Comunes           | [Ver docs](docs/MODULO_AREAS_COMUNES.md)  | Registro de áreas y sistema de reservas                                                                      |
| Control de expensas     | [Ver docs](docs/CONTROL_EXPENSAS.md)      | Medidores, agua, servicios comunes, reparto y comprobantes                                                   |
| Inquilinos y alquileres | [Ver docs](docs/CONTROL_EXPENSAS.md)      | Ocupación temporal, acuerdo de expensas y portal del residente                                               |
| Automatizaciones        | [Ver docs](docs/AUTOMATIZACIONES.md)      | Emisión mensual, OCR de medidores, notificaciones, mantenimiento, incidencias, informes y respaldos cifrados |
| Acceso QR               | [Ver docs](docs/MODULO_ACCESO_QR.md)      | Generación de QR, autorización firmada y escáner del guardia                                                 |
| Reportes administrativos | [Ver docs](docs/REPORTES.md)              | Diez informes filtrables; expensas, pagos, lecturas, gastos, comprobantes, propiedad y actividad residencial |

## Manual de usuario

La guía completa para administración, copropietarios, inquilinos y portería está en [Manual de usuario](docs/MANUAL_USUARIO.md). Para imprimir o compartir la guía, consulta `docs/presentacion/Manual_de_usuario_HABINEXO.pdf`. También se puede abrir desde la sección **Ayuda** del menú lateral en cada perfil.

---

## 👥 Roles del Sistema

| Rol             | Acceso                   | Funciones principales                                                                                      |
| --------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| **Admin**       | `/dashboard/admin`       | Gestionar unidades, propietarios, áreas comunes, comunicados                                               |
| **Propietario** | `/dashboard/propietario` | Ver sus unidades, reservar áreas, registrar visitantes, generar QR                                         |
| **Inquilino**   | `/dashboard/inquilino`   | Consultar su unidad y expensas, cargar comprobantes y gestionar sus reservas y visitas durante el alquiler |
| **Guardia**     | `/dashboard/guardia`     | Escanear códigos QR de visitantes y verificar acceso en tiempo real                                        |

---

## ⚙️ Instalación

Requiere Node.js 24.x y PostgreSQL. Los pasos siguientes son para una base vacía. Si ya utilizaste `prisma db push`, consulta [la guía de migraciones](docs/MIGRACIONES.md) antes de adoptar el historial.

```bash
# 1. Clonar el repositorio
git clone <url-del-repo>
cd edificio-app

# 2. Instalar dependencias
npm ci

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con DATABASE_URL, AUTH_SECRET, NEXT_PUBLIC_APP_URL y BACKUP_ENCRYPTION_KEY

# 4. Generar cliente Prisma y migrar la base de datos
npx prisma generate
npm run db:migrate

# 5. (Solo desarrollo) Poblar una base local con datos de prueba
npm run db:seed

# 6. Comprobar configuración e iniciar aplicación y motor de tareas
npm run config:check
npm run dev
```

---

## Verificaciones

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Las pruebas usan datos simulados y PostgreSQL embebido (PGlite), sin leer las variables de entorno ni conectar con la base de la aplicación. Las fuentes Geist se incluyen localmente en el proyecto.

El OCR se prepara automáticamente durante la instalación y el build; las fotos se reconocen en el navegador con modelos locales. `npm start` también inicia el motor de tareas. Consulta [la guía de automatizaciones](docs/AUTOMATIZACIONES.md) para reglas, comprobantes, correo, alojamiento permanente y recuperación de respaldos.

No ejecutes la semilla en la base de producción. Las cuentas y los datos de semilla son únicamente para desarrollo local.

---

## Publicar desde GitHub en Vercel

Esta copia es independiente del repositorio de trabajo anterior y utiliza `main` como rama principal. Para publicarla, crea un repositorio nuevo en tu cuenta de GitHub y súbela con estos comandos desde la carpeta del proyecto:

```bash
git remote add origin https://github.com/TU-USUARIO/TU-REPOSITORIO.git
git push -u origin main
```

Después, importa ese repositorio desde Vercel y deja `main` como rama de producción. El proyecto se despliega mediante la integración de GitHub de Vercel; no requiere la CLI de Vercel. `vercel.json` ya define Next.js, `npm ci` y `npm run build`.

Antes del primer despliegue:

1. Crea una base PostgreSQL en Neon y configura `DATABASE_URL` en las variables de entorno de Vercel.
2. Configura `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL` con el dominio final, `BACKUP_ENCRYPTION_KEY` (64 caracteres hexadecimales), `BLOB_READ_WRITE_TOKEN` para los respaldos privados y `CRON_SECRET` para la tarea diaria.
3. Si utilizarás recuperación de contraseña y avisos por correo, configura además `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` y `SMTP_PASS`.
4. Aplica las migraciones con `npm run db:migrate` apuntando a la base de producción, antes de habilitar el sistema. No ejecutes `npm run db:seed` en esa base.
5. Confirma que `main` sea la rama de producción; las otras ramas generan previsualizaciones.

Con la integración activa, cada push a GitHub inicia una compilación en Vercel. Revisa el resultado del despliegue y prueba el acceso, el envío de lecturas y la publicación mensual.

---

## 📁 Estructura del Proyecto

```
edificio-app/
├── app/
│   ├── api/                    # Endpoints del backend
│   │   ├── areas-comunes/      # CRUD de áreas comunes
│   │   ├── auth/               # NextAuth handlers
│   │   ├── comunicados/        # CRUD de comunicados
│   │   ├── dashboard/          # Estadísticas del admin
│   │   ├── propietario/        # APIs del portal propietario
│   │   ├── propietarios/       # CRUD de propietarios
│   │   ├── reservas/           # Sistema de reservas
│   │   ├── roles/              # Consulta de roles
│   │   ├── unidades/           # CRUD de unidades
│   │   └── usuarios/           # Gestión de usuarios
│   ├── dashboard/
│   │   ├── admin/              # Portal del Administrador
│   │   ├── guardia/            # Portal del Guardia (escáner QR)
│   │   └── propietario/        # Portal del Propietario
│   ├── login/                  # Pantalla de inicio de sesión
│   └── validar-acceso/         # Validación pública de QR
├── components/
│   ├── areas-comunes/          # Componentes de áreas comunes
│   ├── dashboard/              # Widgets del dashboard
│   ├── layout/                 # Sidebars (Admin, Propietario, Guardia)
│   ├── ui/                     # Componentes shadcn/ui
│   └── usuarios/               # Componentes de gestión de usuarios
├── docs/                       # Documentación técnica por módulo
├── hooks/                      # Custom React Hooks
├── lib/                        # Auth, Prisma client, utilidades
├── prisma/                     # Schema y seed de la base de datos
└── types/                      # Tipos TypeScript compartidos
```

---

## 📄 Licencia

Proyecto de Grado — © 2025. Todos los derechos reservados.
