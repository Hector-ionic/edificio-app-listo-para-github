# Automatizaciones de Habinexo

## Uso diario

Abre **Administración → Automatizaciones**. El panel muestra reglas, actividad del motor, borradores de expensas, errores con reintento, informes, respaldos y registro de cambios. Las tareas se ejecutan aunque nadie tenga el navegador abierto, mientras el servidor y su proceso de trabajo continúen encendidos.

| Función | Funcionamiento | Intervención necesaria |
| --- | --- | --- |
| Expensas | Prepara borradores desde el día configurado y emite una vez por unidad y mes cuando todas las lecturas y los criterios aprobados están completos. Revisa datos faltantes cada 15 minutos. | Registrar o confirmar las lecturas y establecer las tarifas. |
| Avisos de expensas | Recuerda el importe orientativo y la fecha de atención en administración; solicita el comprobante externo si falta respaldo. | Revisar el documento, sin validar ni recibir pagos. |
| Lectura con foto | Reconoce números en el navegador con recursos OCR locales. Guarda una propuesta con foto, confianza y advertencias de consumo. | Confirmar el número; el OCR puede equivocarse. No se factura directamente una foto. |
| Reservas | Aprueba reservas válidas de propietarios dentro de horarios, sin superposición y con duración máxima configurada; las demás quedan pendientes. Avisa del cambio de estado y recuerda reservas para el día siguiente. | Definir áreas, horarios y duración máxima. |
| Visitas | Valida día, franja horaria y entrada única. Registra entrada/salida y avisa al propietario. | El guardia verifica identidad y registra cada ingreso y salida. |
| Mantenimiento | Crea trabajos por calendario, los asigna a administración o guardia y avisa de atrasos. Tras una interrupción genera un trabajo vencido y avanza a la siguiente fecha futura. | Crear planes reales y registrar el trabajo completado. |
| Incidencias | Recibe fotos y comentarios privados, asigna seguridad a un guardia y otras categorías a administración, conserva historial y alerta de asuntos sin resolver después de tres días. | Atender, documentar y resolver el problema. El propietario puede cerrar una incidencia resuelta. |
| Reportes mensuales | Resume importes orientativos, agua variable, parte fija, gastos comunes, consumo y documentos por unidad. | Consultar por mes, guardar, descargar PDF directamente, exportar CSV o imprimir. |
| Respaldos | Crea una copia cifrada diaria con tablas, fotos almacenadas y esquema; verifica su integridad al crearla. | Conservar la clave y una copia fuera del servidor. |
| Notificaciones | Bandeja privada por usuario, avisos de comunicados y eventos, marcado de leídas. | Configurar SMTP si se desea entregar también por correo. |

Los comprobantes se archivan o se devuelven para corregir el documento. Ninguna revisión confirma un pago ni modifica el importe publicado. Las propuestas de lectura no pueden sobrescribir períodos facturados, revisarse dos veces ni registrar una lectura menor que la anterior.

## Arranque

```bash
npm ci
npm run db:migrate
npm run config:check
npm run dev
```

Para ejecutar la compilación de producción:

```bash
npm run config:check -- --production
npm run build
npm start
```

Los comandos `dev` y `start` arrancan Next.js y el trabajador juntos. Si uno termina, el supervisor detiene el otro. El trabajador comprueba tareas aproximadamente cada minuto; espera cinco segundos al arrancar y vuelve a intentar si el servidor aún no está disponible. No instala servicios de Windows ni configura el encendido del equipo.

Para un servidor permanente, usa el gestor de procesos de tu alojamiento para mantener y reiniciar `npm start`. Si ejecutas Next por separado, arranca `npm run automation:worker` como proceso adicional. `APP_INTERNAL_URL` debe apuntar a ese servidor, sin credenciales en la URL.

En un alojamiento sin procesos permanentes, se puede configurar un programador externo para hacer **POST /api/interno/automatizaciones** cada minuto con `Authorization: Bearer <AUTOMATION_TOKEN>`. Las solicitudes sin autorización se rechazan. No guardes ese secreto en variables `NEXT_PUBLIC_*` ni en el navegador. Los respaldos necesitan almacenamiento privado persistente; el disco temporal de una función no lo sustituye.

En Vercel Hobby, `vercel.json` programa **GET /api/interno/automatizaciones** una vez al día con `0 10 * * *`: 10:00 UTC, equivalente a las 06:00 de Bolivia. Configura `CRON_SECRET` en Vercel; la plataforma lo envía en la cabecera `Authorization` y el GET sólo acepta ese secreto. El POST conserva `AUTOMATION_TOKEN` para el trabajador local o un programador externo. [Hobby permite cron diario con precisión dentro de la hora](https://vercel.com/docs/cron-jobs/usage-and-pricing); la ejecución puede ocurrir entre las 06:00 y las 06:59. Esta programación diaria no ofrece los reintentos cada minuto del trabajador local. El botón del panel permite ejecutar un ciclo adicional cuando se necesitan avisos o tareas inmediatas.

El motor utiliza claves únicas, adquisición exclusiva de tareas y una concesión de diez minutos. Recupera trabajos interrumpidos, reintenta errores hasta cinco intentos y los muestra en el panel. Esperar una lectura o configuración no consume intentos. Desactivar un módulo pausa también sus trabajos pendientes. El interruptor general detiene el procesamiento programado.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | PostgreSQL de la aplicación; debe tener todas las migraciones. |
| `AUTH_SECRET` | Secreto de sesiones y firma de acceso. |
| `NEXT_PUBLIC_APP_URL` | URL de la aplicación. Localmente: `http://localhost:3000`. En el despliegue será el dominio HTTPS elegido. |
| `NEXTAUTH_URL` | URL de autenticación, alineada con la URL pública. |
| `AUTOMATION_TOKEN` | Secreto del endpoint interno. Si se omite, servidor y trabajador lo derivan de AUTH_SECRET. |
| `CRON_SECRET` | Secreto independiente para el GET del cron de Vercel; no se deriva de las sesiones ni del token del trabajador. |
| `APP_INTERNAL_URL` | Opcional; destino del trabajador. Por defecto `http://127.0.0.1:<PORT>`. |
| `BACKUP_ENCRYPTION_KEY` | Clave de 32 bytes expresada como 64 caracteres hexadecimales. Necesaria para respaldar y recuperar. |
| `APP_DATA_DIR` | Directorio privado persistente local; por defecto `.data`. No debe estar dentro de `public`. |
| `BACKUP_STORAGE`, `BLOB_READ_WRITE_TOKEN` | En Vercel, almacén Blob privado conectado al proyecto. Se guardan copias AES-256-GCM; no se usa disco temporal ni acceso público. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` | Entrega de correo opcional. Además hay que activar el canal en el panel. |
| `RESTORE_DATABASE_URL` | Base vacía de recuperación, distinta de la aplicación. Solo la usa el comando de restauración. |

Genera cada secreto por separado con:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Guárdalos directamente en el entorno o gestor de secretos. Conserva la clave de los respaldos antiguos si la cambias. `.env.local`, `.data`, `.cache` y los modelos OCR generados no se versionan. El correo de automatizaciones viene desactivado. Los envíos SMTP son reintentables; un corte entre la aceptación del servidor de correo y el registro en la base podría repetir un mensaje.

## Alcance de los comprobantes

El residente carga un PDF o fotografía de hasta 4 MB del pago realizado fuera del sistema. La administración revisa su legibilidad y referencia. Los endpoints anteriores de pagos y conciliación responden HTTP 410; las tareas bancarias antiguas no se ejecutan. Los registros anteriores se conservan como historial separado.

## Restauración de respaldos

Las copias usan AES-256-GCM, compresión y verificación SHA-256. Solo administración puede descargarlas. Incluyen las fotos guardadas en la base; no incluyen archivos externos ni las claves de entorno.

Verificación segura en PostgreSQL embebido, sin tocar la base de la aplicación:

```bash
npm run backup:verify -- .data/backups/archivo.edabackup
```

El comando necesita la clave original y las dependencias de desarrollo instaladas para PGlite. Descifra la copia, reconstruye el esquema e inserta sus filas comprobando restricciones. No basta con comprobar que el archivo existe.

Para recuperar en otra base vacía, configura `RESTORE_DATABASE_URL` y ejecuta:

```bash
node scripts/restore-backup.mjs .data/backups/archivo.edabackup --restore
```

La restauración se realiza en una transacción y rechaza una base de destino con tablas. Antes de cambiar DATABASE_URL, verifica el esquema restaurado contra la versión del proyecto que generó la copia. Registra esas migraciones como aplicadas con `prisma migrate resolve --applied <migración>`, usando la conexión de recuperación, conforme a [MIGRACIONES.md](MIGRACIONES.md). El archivo restaura las tablas de negocio, pero no el historial interno de Prisma.

Los respaldos diarios se conservan en el directorio configurado; no se borran automáticamente. Define capacidad y retención en el alojamiento. Para cubrir una pérdida del servidor, configura una copia del directorio a almacenamiento externo y guarda la clave por separado.

## Verificación del cambio de alcance

La migración `20261006000100_control_expensas_residentes` renombra las tablas sin borrar registros, incorpora alquileres, gastos y comprobantes, y deja las tarifas pendientes de confirmación. Se comprueba en PostgreSQL embebido antes de aplicarla en un entorno real. Consulta [CONTROL_EXPENSAS.md](CONTROL_EXPENSAS.md) para criterios y nombres de tablas.
