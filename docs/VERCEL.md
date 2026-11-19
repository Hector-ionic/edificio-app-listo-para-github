# Publicación de HABINEXO

El proyecto activo utiliza el repositorio privado `rickyasg/edificio-app`, rama `ManuDev`, y el proyecto Vercel `habinexo`. El repositorio `edificio-app-deploy` no forma parte de esta publicación.

## Configuración

Node.js 24.x, Next.js 16.3.8, `npm ci` y `npm run build`. El cliente Prisma se genera al instalar. La base Neon ya tiene las migraciones de control de expensas y residentes; no se ejecuta el seed ni se reinicializa la base al publicar.

Las variables se configuran en producción: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `BACKUP_ENCRYPTION_KEY`, `AUTOMATION_TOKEN`, `CRON_SECRET`, `BACKUP_STORAGE=blob` y `BLOB_READ_WRITE_TOKEN`. Los tres URL apuntan al dominio HTTPS publicado. Las credenciales permanecen fuera de Git y de los archivos enviados al despliegue. SMTP es opcional; sin sus credenciales, las notificaciones internas siguen disponibles y no se entrega correo externo.

## Respaldos y tareas

El almacén `habinexo-respaldos` es privado y conserva copias cifradas AES-256-GCM. Los respaldos locales anteriores se conservan en el equipo; no se incluyen en un push ni se trasladan con el código. Mantener la clave de recuperación y una copia aparte. La descarga requiere una cuenta Admin y comprueba SHA-256.

El cron diario de Hobby ejecuta GET `/api/interno/automatizaciones` con `CRON_SECRET` alrededor de las 06:00 de Bolivia. La administración puede ejecutar otro ciclo desde el panel. El trabajador local continúa usando POST y `AUTOMATION_TOKEN`. Los comprobantes admiten hasta 4 MB para dejar margen al límite del alojamiento.

## Publicación

Se valida con `npm test`, `npm run lint` y `npm run build`, y se sube la rama `ManuDev` a GitHub. Vercel publica directamente la carpeta actual con `vercel --prod`, vinculada a `habinexo`. La integración automática de GitHub requiere que el propietario conceda a Vercel acceso al repositorio privado; actualmente no está conectada. Una actualización de GitHub por sí sola no publica nuevos cambios.

Dominio: https://habinexo.vercel.app
