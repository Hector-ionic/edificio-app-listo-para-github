# Habinexo: control de expensas residenciales

El sistema calcula y comunica importes orientativos. La atención del pago ocurre fuera de Habinexo, en administración. El residente carga después el comprobante real para conservarlo en el historial. Archivar o devolver un documento no confirma una operación bancaria ni modifica los importes publicados.

## Agua y medidores internos

El edificio recibe una factura general. Cada departamento tiene un medidor interno cuya lectura es acumulativa en m³. El consumo del período es la lectura actual menos la anterior. El primer registro necesita una lectura anterior real: no se supone que el medidor empieza en cero. La fotografía asistida por OCR requiere confirmación de la administración.

El cálculo muestra por separado el consumo, el importe variable por m³ y la parte fija de agua asignada a cada unidad. La tarifa que se configura es un criterio interno de distribución aprobado por administración, respaldado por la factura y el acuerdo aplicable; no sustituye la estructura tarifaria del proveedor. El cargo fijo configurado corresponde a la **parte por unidad**, no al total del edificio.

Antes de publicar, administración debe registrar fuente, fecha de aprobación y confirmación de los criterios. Los valores predeterminados son cero y no están confirmados. Las tarifas antiguas se conservan pero requieren revisión tras la migración. Para fijar los valores reales se necesita la factura general vigente con proveedor, categoría, consumo, cargos y período.

La [rendición de SEMAPA de 2019](https://www.semapa.gob.bo/resources/plugins/tiny_mce/plugins/filemanager/source/transparencia/informe2019.pdf) distingue cargos fijos, categorías y tramos de consumo. Es una referencia histórica; sus montos no se incorporan como tarifa vigente. La RAR AAPS 56/2022 se refiere a ELAPAS de Sucre y no se utiliza para un edificio atendido por SEMAPA.

## Gastos comunes

En **Control de expensas → Servicios y gastos comunes**, registra electricidad e iluminación común, alumbrado público cuando corresponda a una factura del edificio, ascensor, limpieza, seguridad y portería, mantenimiento, agua de áreas comunes y otros conceptos. Cada registro tiene período, detalle, importe, fecha, referencia y aprobación.

Sólo los gastos aprobados participan del reparto. El agua común debe corresponder a consumo adicional identificado: no se debe cargar otra vez la factura general cuando ya se distribuye mediante el cálculo de agua.

Los coeficientes positivos representan la participación acordada de cada unidad. Todos iguales producen un reparto igual. Se incluyen unidades desocupadas y se excluyen áreas comunes; el acuerdo de administración puede ajustar los coeficientes. La distribución se realiza en centavos y conserva exactamente el importe aprobado. Si no hay gastos mensuales aprobados, se utiliza la cuota común fija aprobada y se identifica ese criterio en el desglose.

La publicación necesita todas las lecturas residenciales y los criterios confirmados. Es única por unidad y período. Conserva tarifa, parte fija, coeficiente y conceptos de reparto. Los gastos de un mes publicado quedan bloqueados; un cambio de tarifas o coeficientes se aplica a futuros cálculos.

## Propietarios, inquilinos y alquileres

El propietario mantiene la relación de propiedad. El alquiler registra inquilino, unidad, fecha de ingreso, fecha de salida, habitantes y acuerdo de expensas. El responsable puede ser propietario, inquilino o compartido; el sistema registra el acuerdo y no presume obligaciones legales.

La fecha de salida es exclusiva: el acceso termina ese día. Se permiten alquileres contiguos, pero no superpuestos en una misma unidad. El inquilino sólo accede a su alquiler vigente, sus autorizaciones y documentos. Al finalizar, se revocan permisos y se cancelan autorizaciones futuras. La ocupación visible distingue contratos vigentes, futuros y datos pendientes de completar.

## Comprobantes y reportes

El residente carga PDF, JPEG, PNG o WebP de hasta 4 MB. Este límite deja margen para el formulario de carga dentro del [máximo de 4,5 MB de Vercel Functions](https://vercel.com/docs/functions/limitations). Los documentos se guardan de forma privada con huella SHA-256; repetir el mismo archivo para una expensa se rechaza. Administración puede archivarlo o solicitar corrección con una nota. Las rutas antiguas de pagos y conciliación responden HTTP 410 y las tareas bancarias anteriores se omiten.

**Reportes mensuales** permite elegir mes y año, consultar el desglose por unidad, consumo, gastos aprobados y pendientes, alquileres durante el mes y documentos recibidos, archivados o pendientes de revisión. La consulta no escribe en la base. Guardar reporte conserva una versión consultable; El botón Generar PDF descarga directamente un archivo con resumen, servicios comunes, desglose por unidad y estado de los comprobantes. Las tablas se distribuyen en páginas A4 con cabeceras repetidas y numeración; no depende del diálogo de impresión. CSV y PDF incluyen el alcance orientativo.

## Tablas de la base de datos

Los nombres del código Prisma se conservan para no romper integraciones internas. Los nombres físicos se traducen mediante `@@map` y una migración con `ALTER TABLE ... RENAME`, conservando registros y relaciones.

| Tabla física | Contenido |
| --- | --- |
| unidades | Departamentos y unidades del edificio |
| propietarios | Personas propietarias |
| propietarios_unidades | Relación de propiedad |
| inquilinos | Personas que alquilan |
| alquileres | Ocupación temporal y acuerdos de expensas |
| calculos_expensas | Importes mensuales publicados y desglose |
| gastos_comunes | Servicios y gastos generales por período |
| configuracion_expensas | Criterios internos aprobados |
| lecturas_medidores_agua | Lecturas y consumo de medidores internos |
| comprobantes_expensas | Archivos y revisión documental |
| pagos_historicos_anteriores | Registros existentes del alcance anterior, sin nuevas operaciones |
| movimientos_bancarios_historicos | Historial anterior, sin conciliación activa |
| reportes_mensuales | Resúmenes guardados |
| borradores_expensas | Estado de preparación, sin importes inventados |
| usuarios / roles / tokens_recuperacion | Cuentas, permisos y recuperación de contraseña |
| areas_comunes / reservas_areas_comunes | Espacios y reservas |
| visitas | Autorizaciones y entradas/salidas |
| comunicados / notificaciones | Avisos generales y privados |
| planes_mantenimiento / tareas_mantenimiento | Calendario y trabajos realizados |
| incidencias / historial_incidencias | Problemas reportados y seguimiento |
| configuracion_automatizaciones / tareas_automaticas | Reglas y ejecución programada |
| respaldos / lecturas_propuestas / auditoria_eventos | Recuperación, propuestas OCR y registro de cambios |

## Migración y comprobación

`20261006000100_control_expensas_residentes` conserva los datos existentes y agrega restricciones de importes, coeficientes, fechas y duplicación documental. No reinicializa la base. Genera el cliente Prisma y aplica el historial en el entorno de destino después de respaldarlo. Los respaldos nuevos usan los nombres físicos y ordenan entidades referenciadas antes que sus registros dependientes.

Las pruebas automáticas utilizan datos simulados y PostgreSQL embebido; comprueban autorizaciones, reparto exacto, documentos, alquileres y conservación de registros. No se utiliza la base real para estas pruebas.

### Resultado de la comprobación local — 6 de octubre de 2026

- 162 pruebas automáticas aprobadas, incluidas autorización, documentos, reparto, alquileres y migración con registros existentes.
- ESLint y TypeScript aprobados; compilación de producción completada.
- Portada y acceso respondieron HTTP 200 en un servidor temporal con conexión de base ficticia.
- Contraste de colores comprobado por luminancia en temas claro y oscuro.
- La navegación se comprobó en el navegador, incluido el despliegue de Propietarios y la selección de pestañas de expensas.
- La migración se probó con datos existentes y posteriormente se aplicó a la base configurada, con un respaldo cifrado previo de 27 tablas y 91 registros. La base ahora contiene 31 tablas de negocio. Se comprobó que los 29 registros previos de las entidades principales conservan exactamente sus campos originales.
- El servidor local actualizado se ejecuta desde `C:\Archivos Hector\Proyecto de grado\edificio-app`. La copia anterior de `C:\Proyecto de grado\edificio-app` se conserva. El acceso administrativo se verificó por HTTP, sin cambiar contraseñas ni volver a ejecutar el seed.
- La publicación corresponde al proyecto HABINEXO, desde el repositorio `rickyasg/edificio-app`, rama `ManuDev`; el espejo anterior permanece separado.

### Navegación comprobada — 6 de octubre de 2026

Las flechas de Propietarios y Control de expensas son controles desplegables reales, con un clic y acceso por teclado. Propietarios incluye listado y registro; el registro abre directamente el formulario y Cancelar vuelve al listado. Los enlaces de servicios comunes y medidores se comprobaron contra la pestaña visible y la URL. ESLint, TypeScript y la compilación finalizaron correctamente. Se guardó una captura del submenú en `../output/software_qa/menu_propietarios_corregido.jpg`.
