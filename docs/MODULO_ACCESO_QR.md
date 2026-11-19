# Control de acceso con QR

El propietario registra una visita mediante POST /api/propietario/mis-visitantes. El servidor comprueba que la unidad le pertenece, valida la fecha y devuelve el identificador y una autorización firmada con AUTH_SECRET (o NEXTAUTH_SECRET).

El QR contiene un enlace /validar-acceso?v=IDENTIFICADOR&t=AUTORIZACION. No contiene los datos personales del propietario. La firma liga el identificador y el día de la visita; cambiar alguno invalida la autorización.

## Consulta del visitante

La página consulta GET /api/acceso/validar, verifica la firma en el servidor y consulta el estado actual en PostgreSQL. Solo muestra nombre del visitante, unidad, fecha y vigencia. No cambia el estado ni registra ingresos. Los enlaces antiguos basados en un JSON Base64 ya no se aceptan como autorizaciones públicas.

## Portería

Admin y Guardia acceden a GET /api/visitantes y GET /api/visitantes/[id]. El escáner acepta los nuevos enlaces y los identificadores anteriores, incluido VISITA:ID. La lectura siempre se valida contra el registro de la base.

PATCH /api/visitantes/[id] permite estas transiciones:

- PROGRAMADA → EN_CURSO: solo durante el día autorizado en America/La_Paz.
- EN_CURSO → FINALIZADA: registra la salida, incluso si cruza la medianoche.
- PROGRAMADA → CANCELADA: revoca la autorización.

Las transiciones se comprueban en el servidor dentro de una transacción. Repetir una transición ya realizada conserva sus marcas de tiempo. Una visita finalizada o cancelada no vuelve a ingresar.

## Fechas

Las fechas de calendario se almacenan como YYYY-MM-DD a medianoche UTC. lib/dates.ts conserva ese día para mostrarlo, y calcula el día actual con la zona boliviana. No se concatena otra hora a una fecha ISO ni se calcula la vigencia según la zona del dispositivo del guardia.

## Pruebas

npm test cubre firmas falsificadas, consulta pública sin autorización, fechas bolivianas y rechazo de ingresos futuros o salidas sin entrada.
