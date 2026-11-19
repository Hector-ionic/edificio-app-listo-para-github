# Instalación y migraciones

## Base nueva

Configura `DATABASE_URL` en `.env`, ejecuta `npm ci`, `npm run db:migrate` y, solo para datos de demostración, `npm run db:seed`. Node debe ser 22.18 o posterior.

El historial contiene las migraciones de unidades y propietarios, y `20260905000100_complete_application_schema`, que añade usuarios, roles, comunicados, reservas, visitantes, recuperación de contraseña y finanzas. `npm test` ejecuta toda la cadena en PostgreSQL embebido y comprueba tablas, unicidad de expensas y claves foráneas.

El seed usa la conexión del entorno y no cambia las contraseñas de usuarios existentes. Los datos de demostración y sus credenciales están documentados en el README.

## Base existente creada con db push

Una base creada con `prisma db push` puede tener tablas que no constan en `_prisma_migrations`. Antes de desplegar, compara el esquema real con el versionado:

```bash
npx prisma migrate status
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
```

Estos comandos son de inspección. Revisa cualquier diferencia y prepara una copia de respaldo antes de aplicar cambios a una base con datos. Si el esquema coincide por completo, registra con `prisma migrate resolve --applied <nombre>` las migraciones cuyo contenido ya está presente, en orden cronológico. Si hay diferencias, resuélvelas antes de marcar la migración correspondiente como aplicada; marcarla no ejecuta su SQL.

No uses `migrate reset` para adoptar un historial en una base con datos. La migración nueva está probada para instalaciones nuevas y para continuar las dos migraciones anteriores; no vuelve a crear de forma automática tablas añadidas manualmente.

## Conciliación realizada el 5 de septiembre de 2026

La base configurada para desarrollo ya tenía los módulos generales, pero faltaban LecturaAgua, Expensa, Pago, ConfiguracionFinanciera y el índice de reservas por área, fecha y estado. Se generó el SQL de las diferencias y se probó sobre una copia local del esquema con datos de prueba. Después se aplicó dentro de una transacción, comprobando que los registros de las diez tablas existentes conservaran sus cantidades y resúmenes de contenido.

Una vez que `prisma migrate diff` confirmó que no quedaban diferencias, se registró `20260905000100_complete_application_schema` como aplicada. El historial quedó actualizado y las consultas financieras con Prisma funcionan. Este procedimiento corresponde a la conexión de desarrollo; la configuración de producción requiere su propia verificación.

## Sesiones y QR después de actualizar

La migración `20260905000200_automation_operations` añade las franjas horarias de visitas y trece tablas para automatizaciones, notificaciones, borradores, mantenimiento, incidencias, conciliación, informes, respaldos, propuestas OCR y auditoría. Se aplica con `npm run db:migrate`, sin reinicializar la base. El 6 de septiembre de 2026 se aplicó a la conexión local configurada, después de crear una copia cifrada; se comprobaron los 39 registros previos y la ausencia de diferencias de esquema. Reinicia el servidor tras generar el cliente Prisma. La operación está descrita en [AUTOMATIZACIONES.md](AUTOMATIZACIONES.md).

Las sesiones antiguas deberán volver a iniciar sesión, porque ahora se comprueba la versión de la cuenta. Los cambios en una cuenta, su contraseña o su estado revocan sus sesiones anteriores.

Los enlaces anteriores de recuperación de contraseña deben solicitarse nuevamente: el servidor ahora guarda un resumen del token y exige contraseñas de al menos 8 caracteres.

Genera nuevamente los QR que deban abrirse en un navegador: el nuevo enlace incluye una firma. El escáner autenticado conserva compatibilidad con identificadores anteriores, pero siempre consulta el registro actual y valida el día y el estado de la visita.
