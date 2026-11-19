from pathlib import Path
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.oxml.ns import qn
R=Path(__file__).parent
d=Document();s=d.sections[0];s.page_width=Inches(8.5);s.page_height=Inches(11)
s.top_margin=s.bottom_margin=Inches(.75);s.left_margin=s.right_margin=Inches(.85)
n=d.styles['Normal'];n.font.name='Arial';n.font.size=Pt(11);n.paragraph_format.line_spacing=1.12;n.paragraph_format.space_after=Pt(7)
for name,size in [('Title',22),('Heading 1',15),('Heading 2',12)]:
 st=d.styles[name];st.font.name='Arial';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0)
 for b in list(st.element.iter(qn('w:pBdr'))):b.getparent().remove(b)
def p(t):d.add_paragraph(t)
def h(t):d.add_heading(t,1)
def sub(t):d.add_heading(t,2)
def page():d.add_page_break()
d.add_paragraph('Guía para presentar la aplicación web de gestión residencial',style='Title')
p('Hector Manuel Calle Salinas')
p('Esta guía explica qué hace la aplicación, qué puede realizar cada usuario y dónde se encuentran los reportes. Está organizada para acompañar una demostración ante la administración del edificio.')
h('Presentación del sistema')
p('La aplicación reúne la información de departamentos, propietarios, inquilinos, expensas, consumo de agua, reservas, comunicados y visitas. Cada persona ingresa con su cuenta y accede a las funciones que le corresponden. La administración puede consultar los registros y preparar reportes para un período determinado.')
h('Funciones de cada usuario')
sub('Administrador')
p('Gestiona departamentos, propietarios, inquilinos, alquileres, expensas, reservas, comunicados, visitas, incidencias y mantenimiento. Accede a los reportes generales, administra las cuentas y registra cambios de propiedad y bajas sin borrar el historial.')
sub('Propietario')
p('Consulta sus departamentos y expensas, adjunta comprobantes y registra al inquilino de una unidad propia junto con las fechas del alquiler. Puede consultar sus reportes de alquileres, registrar la salida, reservar áreas comunes, revisar comunicados, autorizar visitas y reportar incidencias.')
sub('Inquilino')
p('Consulta la información de su departamento, las expensas y su historial de alquileres. Puede adjuntar comprobantes y utilizar las funciones residenciales habilitadas durante su ocupación, como reservas, comunicados y autorización de visitas.')
sub('Guardia o portería')
p('Verifica las autorizaciones de visitantes y registra sus entradas y salidas. Consulta notificaciones y utiliza las funciones de incidencias y mantenimiento permitidas para su cuenta.')
page();h('Control de expensas y consumo de agua')
p('Ubicación: menú de administración → Control de expensas.')
for title,text in [
('Medidores y consumo','Permite identificar el medidor interno de cada departamento y registrar la lectura anterior y la actual. El consumo resulta de restar ambos valores.'),
('Servicios y gastos comunes','Permite registrar electricidad de espacios comunes, ascensor, limpieza y otros servicios, con su importe y período.'),
('Cálculos del mes','Permite consultar los cálculos preparados para cada departamento y revisar el desglose del período.'),
('Comprobantes','Permite revisar y conservar los documentos que adjuntan los residentes. Su recepción y archivo forman parte del registro documental.'),
('Lectura con fotografía','Permite adjuntar una imagen del medidor y revisar la lectura propuesta antes de confirmarla.'),
('Tarifas y criterios','Permite configurar la tarifa interna de agua, la parte fija y los criterios de distribución aprobados por administración.')]:
 sub(title);p(text)
sub('Cómo explicar el cálculo')
p('El edificio recibe una factura general de agua y dispone de medidores internos. La aplicación utiliza las lecturas de cada departamento para obtener su consumo y aplicar las tarifas y los criterios aprobados. El cálculo combina el consumo de agua, su parte fija y los gastos comunes que correspondan.')
p('El sistema informa cuánto corresponde pagar. El residente realiza el pago fuera de la aplicación, con administración, y puede adjuntar el comprobante para conservarlo en su historial. La aplicación no recibe ni procesa pagos; archivar un comprobante tampoco confirma una operación bancaria.')
page();h('Departamentos y residentes')
sub('Departamentos y unidades')
p('Ubicación: menú → Departamentos y unidades. Permite consultar y administrar los espacios registrados y su relación con propietarios y ocupantes.')
sub('Propietarios e historial de propiedad')
p('Ubicación: menú → Propietarios. Desde sus opciones se accede al listado, al registro y a Historial de propiedad. Una compra o venta se registra indicando la unidad, el titular anterior, el nuevo titular y la fecha del cambio. Los períodos anteriores permanecen disponibles para consulta.')
p('Ejemplo para explicar: si una persona fue propietaria del departamento 10 C y después lo vendió, el historial permite distinguir su período del correspondiente al comprador. La venta de una unidad no implica dar de baja al vendedor si conserva otras propiedades.')
sub('Inquilinos y alquileres')
p('Ubicación del administrador: menú → Inquilinos y menú → Alquileres y ocupación. Se registra quién ocupa el departamento, cuándo ingresó y cuándo termina su ocupación. Si no se conoce una fecha de salida, el período queda sin plazo final definido.')
p('Ubicación del propietario: menú → Alquileres e inquilinos. El propietario puede registrar a su inquilino en una unidad propia y consultar los alquileres vinculados con sus departamentos. Se comprueba que los períodos de ocupación no se superpongan.')
sub('Bajas sin pérdida del historial')
p('Dar de baja desactiva a la persona y su acceso, conservando los registros anteriores. La salida de un inquilino y el cambio de propietario se registran con fechas para mantener la continuidad del historial. Los contratos programados deben revisarse al tramitar una baja.')
h('Consultas y filtros')
p('Las pantallas y los reportes ofrecen los filtros que corresponden a cada consulta. En alquileres se puede buscar por persona, departamento, propietario, estado y fechas. El administrador consulta la información general; propietarios e inquilinos acceden a los registros permitidos para sus cuentas.')
page();h('Dónde encontrar los reportes')
p('En el menú del administrador existen tres opciones. Conviene mostrarlas por separado porque responden a consultas diferentes.')
sub('Reportes mensuales')
p('Ubicación: menú → Reportes mensuales. También se accede desde Control de expensas → Reportes y PDF.')
p('Presenta las expensas del mes, consumo de agua, parte fija, gastos comunes y desglose por departamento. Incluye el registro documental de comprobantes y un resumen de actividad del mes.')
p('Para mostrarlo: seleccionar mes y año, revisar los totales y el desglose, y pulsar Generar PDF en la parte superior. También dispone de Descargar CSV, Imprimir y Guardar reporte. Los períodos guardados aparecen al final de la pantalla.')
sub('Actividad por período')
p('Ubicación: menú → Actividad por período. Permite consultar un día, una semana, un mes, un año o un rango personalizado y generar un PDF del período seleccionado.')
p('Resume visitas previstas, ingresos registrados, reservas, incidencias, comprobantes y cálculos de expensas emitidos. La semana comprende de lunes a domingo; los eventos con hora se ubican según el día de Bolivia.')
sub('Reportes de alquileres')
p('Ubicación: menú → Reportes de alquileres. Muestra los departamentos alquilados, las personas vinculadas, las fechas y la duración del alquiler. Permite filtrar y exportar en PDF o CSV.')
p('En el portal del propietario aparece Reportes de alquileres. En el del inquilino aparece Mi historial de alquileres. Cada cuenta consulta la información que le corresponde.')
sub('Qué significan los totales')
p('Las expensas calculadas no representan dinero recaudado. El reporte de actividad muestra los importes completos de los cálculos emitidos en el rango. Tampoco convierte las lecturas mensuales de agua en consumos diarios: para conocer consumos diarios harían falta lecturas de cada día.')
page();h('Servicios para la vida residencial')
sub('Áreas comunes y reservas')
p('Ubicación del administrador: menú → Áreas comunes y menú → Reservas. Los residentes ingresan a Reservas. Se consulta la disponibilidad y se gestionan solicitudes para los espacios registrados, como el salón de copropietarios y el churrasquero, conforme a las reglas del edificio.')
sub('Comunicados y notificaciones')
p('Ubicación: menú → Comunicados y menú → Notificaciones. Administración publica los avisos y los residentes pueden consultarlos. Las notificaciones reúnen mensajes relacionados con las operaciones del sistema. El envío de correo depende de que el servicio esté configurado en el entorno utilizado.')
sub('Visitas y accesos')
p('El residente utiliza Mis visitas y Autorizar visita con QR. Administración accede a Visitas y accesos; portería, a Ingreso y salida de visitas. El guardia verifica la autorización y registra los movimientos. El código QR permite consultar la autorización; portería realiza la verificación de identidad del visitante.')
sub('Incidencias y mantenimiento')
p('Ubicación del administrador y guardia: Incidencias y mantenimiento. Los residentes acceden a Mis incidencias. Permite reportar problemas, consultar su seguimiento y gestionar trabajos según los permisos de cada cuenta. Por ejemplo, una falla del ascensor puede registrarse para dar seguimiento a su atención.')
h('Administración del sistema')
sub('Cuentas y permisos')
p('Ubicación: menú del administrador → Cuentas y permisos. Permite administrar los accesos y los roles. Cada portal presenta las funciones correspondientes al usuario autenticado.')
sub('Automatizaciones y respaldos')
p('Ubicación: menú del administrador → Automatizaciones y respaldos. Incluye reglas de funcionamiento, actividad reciente, informes mensuales, respaldos cifrados y registro de cambios. Las tareas programadas necesitan su proceso de ejecución configurado y activo en el servidor.')
page();h('Consulta de propietarios e inquilinos en los reportes')
p('El reporte de alquileres relaciona al departamento con su inquilino y los propietarios vinculados durante el período del alquiler. No es un padrón completo de personas: quien no tiene un alquiler relacionado puede no aparecer en este reporte.')
sub('Consultar los alquileres de un propietario')
p('Ingresar como administrador a Reportes de alquileres. Seleccionar Copropietario o buscar por nombre, elegir el departamento si corresponde y establecer Ocupación desde y Ocupación hasta. Aplicar la consulta y revisar los resultados antes de exportar en PDF o CSV.')
sub('Consultar la ocupación de un inquilino')
p('En Reportes de alquileres, buscar el nombre o apellido del inquilino y seleccionar el rango. El resultado permite identificar qué departamento ocupó y las fechas registradas. El propietario consulta sus alquileres desde su portal; el inquilino accede a Mi historial de alquileres.')
sub('Información disponible por alquiler')
for item in ['Departamento y nombre del inquilino.','Propietarios relacionados con el período de alquiler.','Fecha de inicio y fecha de fin, cuando está registrada.','Duración total pactada y días transcurridos hasta la fecha de corte.','Estado vigente, programado o finalizado.','Responsable de expensas en la consulta en pantalla.']:
 p('• '+item)
p('El resumen cuenta alquileres, estados, departamentos y copropietarios relacionados. El PDF y el CSV incluyen la identificación del departamento, propietarios e inquilino, ingreso, salida, duración y estado. El responsable y los acuerdos de expensas forman parte del registro, pero no todos esos campos aparecen en ambos archivos exportados.')
sub('Cómo interpretar las fechas')
p('La fecha de fin es el primer día sin ocupación. Un alquiler que empieza el 1 de octubre y termina el 1 de noviembre cubre la ocupación de octubre. El rango de búsqueda incluye los alquileres que coinciden con esos días, aunque hayan empezado antes. Sin fecha de fin registrada, no se calcula una duración total cerrada.')
page();h('Contratos e historial de propiedad')
sub('Registro del período de alquiler')
p('Alquileres y ocupación conserva las fechas, el departamento, el inquilino, la cantidad de habitantes y el responsable de expensas. Ese registro permite consultar la ocupación y preparar reportes. No equivale a un contrato legal generado por la aplicación: actualmente no se identificó una función para redactar, firmar o adjuntar el contrato de alquiler.')
sub('Historial de propietarios')
p('Propietarios → Historial de propiedad permite consultar quién estuvo vinculado a un departamento y desde qué fecha hasta qué fecha. Es una consulta distinta del reporte de alquileres: el período de propiedad y el de ocupación pueden comenzar o terminar en fechas diferentes. Una venta no implica que termine el alquiler existente.')
sub('Cobertura verificada y funciones pendientes')
p('Disponible: consulta de propietarios e inquilinos en sus módulos; reporte conjunto de alquileres con personas, departamentos, fechas y duración; filtros y exportación PDF o CSV del reporte de alquileres; consulta del historial de propiedad y conservación de registros tras la baja.')
p('No se identificaron reportes independientes exportables del padrón completo de propietarios o del padrón completo de inquilinos, ni una exportación específica del historial de propiedad. Tampoco se identificó un archivo de contratos firmados. Estas funciones no deben anunciarse como disponibles.')
p('El filtro por copropietario ofrece los titulares actuales. Para una consulta histórica tras una compraventa conviene contrastar el resultado con Historial de propiedad. El estado del alquiler se calcula a la fecha de corte actual; seleccionar un rango anterior no lo convierte en un estado histórico a esa fecha.')
sub('Ejemplo para demostrar la consulta')
p('Elegir un propietario con alquileres registrados, seleccionar un departamento y consultar el período correspondiente. Señalar en la pantalla el inquilino, ingreso, salida y duración. Descargar el PDF y verificar que conserve el filtro aplicado. Luego abrir Historial de propiedad para explicar la diferencia entre ser titular y ocupar el departamento. Si no existen alquileres registrados en el rango, se mostrará una consulta vacía.')
page();h('Diseño y tecnología')
p('La interfaz contempla computadora, tableta y teléfono. El menú puede contraerse en escritorio y desplegarse en pantallas pequeñas. Se dispone de tema claro y oscuro. Las tablas y tarjetas organizan la información para facilitar su consulta.')
p('La aplicación utiliza Next.js y React para la interfaz y el funcionamiento web. Prisma permite trabajar con PostgreSQL, cuya base de datos se aloja en Neon. La información se organiza por roles y los reportes pueden descargarse en los formatos disponibles en cada módulo.')
h('Orden sugerido para la demostración')
steps=[
'Ingresar como administrador y presentar el panel general.',
'Mostrar un departamento, su propietario y la consulta del historial de propiedad.',
'Abrir Alquileres y ocupación y explicar las fechas de ingreso y salida.',
'Entrar a Control de expensas y recorrer medidores, gastos, tarifas y cálculo mensual.',
'Mostrar el registro de comprobantes y aclarar que el pago se realiza fuera del sistema.',
'Abrir Reportes mensuales, elegir un período y mostrar la opción Generar PDF.',
'Mostrar Actividad por período y Reportes de alquileres con sus filtros y exportaciones.',
'Recorrer reservas, comunicados e incidencias.',
'Ingresar al portal de un propietario o inquilino para explicar la diferencia de permisos.',
'Terminar con portería, mostrando la autorización y el registro de visitas.'
]
for i,x in enumerate(steps,1):p(f'{i}. {x}')
h('Cierre de la exposición')
p('La aplicación permite que administración y residentes consulten información organizada del edificio, con registros históricos y reportes para revisar cada período. Para aprovecharla en el trabajo cotidiano es necesario mantener actualizados los residentes, los alquileres, las lecturas y las reglas de cálculo.')
p('Antes de la demostración conviene comprobar el ingreso de las cuentas, los datos que se mostrarán y la descarga de los PDF en el equipo utilizado. Las funciones descritas corresponden a la versión de trabajo revisada; esta guía no certifica que la versión publicada esté actualizada ni sustituye una prueba de uso con la administración.')
d.core_properties.author='Hector Manuel Calle Salinas';d.core_properties.title='Guía para presentar la aplicación web de gestión residencial'
d.save(R/'Guía general del software para exposición.docx')
print('Documento creado')
