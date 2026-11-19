# Autenticación y permisos

NextAuth 5 usa Credentials y sesiones JWT en cookies. El identificador puede ser email o documento de identidad del propietario. Las contraseñas se verifican con bcrypt; las cuentas inactivas y los roles desconocidos no pueden iniciar sesión.

Los roles se normalizan a Admin, Propietario y Guardia mediante lib/roles.ts. El callback JWT consulta la cuenta actual y compara updatedAt con la versión guardada al iniciar sesión: desactivar, modificar o eliminar una cuenta revoca sus sesiones anteriores.

## Páginas y API

proxy.ts protege los portales y reconoce las cookies seguras de HTTPS. Los layouts vuelven a validar la sesión en el servidor. /login permanece accesible para reemplazar una sesión revocada.

Cada API de negocio invoca requireRoles de lib/api.ts antes de leer o modificar datos. La función comprueba sesión, cuenta activa y rol actual en PostgreSQL. Devuelve 401 sin sesión o con una cuenta inactiva, y 403 cuando falta permiso.

- Admin: administración general y validación financiera.
- Propietario: sus unidades, sus reservas, sus visitantes y sus expensas. Las escrituras comprueban pertenencia en el servidor.
- Guardia: visitantes e ingresos/salidas, y consulta de unidades necesaria para portería.

Las excepciones públicas son los endpoints de autenticación y la validación QR con autorización firmada. La consulta QR no permite registrar entradas ni acceder al listado de visitantes.

La convención proxy reemplaza middleware en Next.js 16; referencia oficial: https://nextjs.org/docs/app/api-reference/file-conventions/proxy.

## Verificación

La recuperación valida el correo y la contraseña (mínimo 8 caracteres, máximo 72 bytes por el límite de bcrypt). Los enlaces duran una hora, se almacenan como resúmenes SHA-256 y se consumen en una transacción serializable junto al cambio de contraseña. Un restablecimiento invalida todos los enlaces de la cuenta y sus sesiones anteriores. Los enlaces emitidos antes de esta actualización deben solicitarse otra vez.

Nodemailer se fija mediante overrides también en los peers opcionales de NextAuth y Auth Core para usar la versión 10 corregida. La aplicación utiliza Credentials y su propio transporte SMTP; la prueba de correo verifica la generación del mensaje con esa versión sin enviarlo.

npm test comprueba todos los métodos de las API protegidas sin sesión, cambios de permisos, cuentas desactivadas, aislamiento entre propietarios y cookies HTTP/HTTPS. Los tests usan cuentas simuladas; no envían correos ni usan credenciales del entorno.
