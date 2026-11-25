# Manual de instalación de HABINEXO

## Alcance

Esta guía explica cómo preparar el código de HABINEXO, iniciar una instancia local y publicar la aplicación desde GitHub hacia Vercel. La instalación requiere una base PostgreSQL independiente y credenciales configuradas por quien administra el entorno. No incluye contraseñas ni claves privadas.

## Requisitos

- Windows 10/11 o un sistema compatible con Node.js.
- Node.js 24.x, Git y conexión a internet.
- Una base PostgreSQL vacía para una instalación nueva; puede alojarse en Neon.
- Una cuenta de GitHub y un proyecto de Vercel para la publicación web.

El código fuente del disco no contiene `node_modules`, `.next`, `.env.local` ni las credenciales locales. Ejecute `npm ci` para instalar dependencias desde `package-lock.json` y cree su propio archivo de entorno.

## Instalación local

1. Abra PowerShell en la carpeta `Codigo fuente/edificio-app`.
2. Instale las dependencias con `npm ci`.
3. Copie `.env.example` como `.env.local` y complete los datos de la base PostgreSQL y los secretos requeridos. No reutilice credenciales de producción en un equipo compartido.
4. Genere un secreto diferente para `AUTH_SECRET`, `BACKUP_ENCRYPTION_KEY` y `CRON_SECRET`. Para la clave de respaldo use 64 caracteres hexadecimales, obtenidos con `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
5. Aplique las migraciones con `npm run db:migrate`.
6. Inicie la aplicación con `npm run dev` y abra `http://localhost:3000`.

Para crear registros de prueba, use únicamente una base local vacía y ejecute `npm run db:seed`. El seed no debe ejecutarse en la base de producción. El sistema autentica los perfiles; cree o habilite sus cuentas desde el módulo correspondiente y entregue las credenciales de forma privada.

## Publicación desde GitHub en Vercel

1. Suba el código a la rama de producción del repositorio GitHub.
2. En Vercel, importe ese repositorio y seleccione la rama que recibirá los despliegues.
3. En **Settings > Environment Variables**, configure `DATABASE_URL`, `AUTH_SECRET`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `BACKUP_ENCRYPTION_KEY` y `CRON_SECRET` para los entornos que correspondan.
4. Conecte Vercel Blob y configure `BACKUP_STORAGE=blob` y `BLOB_READ_WRITE_TOKEN` para conservar respaldos privados fuera del almacenamiento temporal del servidor.
5. Antes de habilitar el sitio, aplique las migraciones a la base de producción con `npm run db:migrate`, usando la conexión segura correspondiente. No ejecute `npm run db:seed` en esa base.
6. Si habilitará mensajes por correo, agregue las variables `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` y `SMTP_PASS`. El correo es opcional.
7. Confirme el despliegue en Vercel y revise el inicio de sesión, el registro de lecturas, la publicación mensual y la generación de reportes.

La publicación se realiza desde la integración GitHub de Vercel; no se necesita Vercel CLI. Cada cambio subido a la rama conectada inicia una compilación y un despliegue.

## Respaldo y recuperación

Los archivos `.edabackup` se cifran con `BACKUP_ENCRYPTION_KEY`. La clave no se incluye en el código ni en el paquete del disco. Guárdela por separado, con acceso restringido; sin la clave original no se puede verificar ni recuperar el archivo.

Para comprobar una copia sin modificar una base de datos, ejecute:

```powershell
npm run backup:verify -- .data/backups/archivo.edabackup
```

Para recuperar datos, configure `RESTORE_DATABASE_URL` con una base distinta y vacía, conserve la clave original y ejecute:

```powershell
node scripts/restore-backup.mjs ruta\archivo.edabackup --restore
```

No restaure una copia sobre la base de producción en uso. Después de recuperar una copia antigua, compare su esquema con la versión actual y aplique las migraciones pendientes según `docs/MIGRACIONES.md`.

En el paquete de este proyecto se incluye una copia cifrada verificada del 14 de septiembre de 2026. Esta representa los datos disponibles en esa fecha; no contiene cambios posteriores. Las migraciones incluidas con el código corresponden a la estructura más reciente del software.

## Variables opcionales

`AUTOMATION_TOKEN` se usa para tareas internas en instalaciones locales. `APP_INTERNAL_URL` y `APP_DATA_DIR` permiten definir la dirección del servicio y el almacenamiento local persistente. Las variables SMTP se necesitan solo para entrega de correo. Mantenga todos los secretos fuera de GitHub, de las capturas y de los archivos compartidos.
