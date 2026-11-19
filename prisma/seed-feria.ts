import "dotenv/config"
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import bcrypt from 'bcryptjs'

const connectionString = process.env.DATABASE_URL
if (!connectionString) throw new Error("Configura DATABASE_URL antes de ejecutar el seed")
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('🌱 Iniciando llenado rápido de datos para la feria...')

  const rolPropietario = await prisma.rol.findUnique({ where: { nombre: 'PROPIETARIO' } })
  if (!rolPropietario) throw new Error("Rol PROPIETARIO no encontrado")

  console.log('Creando áreas comunes...')
  const areas = await Promise.all([
    prisma.areaComun.create({ data: { nombre: 'Gimnasio Torre A', descripcion: 'Máquinas y pesas', capacidadMax: 10, horaInicio: '06:00', horaFin: '22:00', activa: true } }),
    prisma.areaComun.create({ data: { nombre: 'Zona BBQ', descripcion: 'Parrilla y mesas', capacidadMax: 15, horaInicio: '10:00', horaFin: '23:00', activa: true } }),
    prisma.areaComun.create({ data: { nombre: 'Salón de Eventos', descripcion: 'Salón principal con cocina', capacidadMax: 50, horaInicio: '08:00', horaFin: '24:00', activa: true } })
  ])

  console.log('Creando unidades y propietarios...')
  const pwd = await bcrypt.hash('password123', 10)

  // Unidad A-201
  const u1 = await prisma.unidad.create({
    data: { numeroNombre: 'A-201', bloque: 'BLOQUE_A', piso: 'PISO_2', tipoUnidad: 'DEPARTAMENTO', superficie: 120, dormitorios: 3, banos: 2, estado: 'HABITADO_PROPIETARIO' }
  })
  
  await prisma.propietario.create({
    data: {
      nombres: 'María', apellidos: 'López', documentoIdentidad: '1122334', genero: 'FEMENINO', email: 'maria@edificio.com', telefono: '77711223', tieneWhatsapp: true,
      usuario: { create: { nombres: 'María', apellidos: 'López', email: 'maria@edificio.com', password: pwd, rolId: rolPropietario.id } },
      unidades: { create: { unidadId: u1.id, cantidadHabitantes: 2, fechaAdquisicion: new Date() } }
    }
  })

  // Unidad B-101
  const u2 = await prisma.unidad.create({
    data: { numeroNombre: 'B-101', bloque: 'BLOQUE_B', piso: 'PISO_1', tipoUnidad: 'DEPARTAMENTO', superficie: 90, dormitorios: 2, banos: 1, estado: 'HABITADO_PROPIETARIO' }
  })
  
  await prisma.propietario.create({
    data: {
      nombres: 'Carlos', apellidos: 'Mendoza', documentoIdentidad: '9988776', genero: 'MASCULINO', email: 'carlos@edificio.com', telefono: '77799887', tieneWhatsapp: true,
      usuario: { create: { nombres: 'Carlos', apellidos: 'Mendoza', email: 'carlos@edificio.com', password: pwd, rolId: rolPropietario.id } },
      unidades: { create: { unidadId: u2.id, cantidadHabitantes: 3, fechaAdquisicion: new Date() } }
    }
  })

  console.log('Creando comunicados...')
  await prisma.comunicado.createMany({
    data: [
      { titulo: 'Fumigación Mensual', contenido: 'Se realizará fumigación en los pasillos de Torre B este sábado a las 09:00 AM.', prioridad: 'ALTA', fechaExpiracion: new Date(Date.now() + 86400000 * 7) },
      { titulo: 'Fiesta de Fin de Año', contenido: 'Invitamos a todos los copropietarios a la reunión anual el 15 de diciembre en el Salón.', prioridad: 'MEDIA', fechaExpiracion: new Date(Date.now() + 86400000 * 30) }
    ]
  })

  console.log('Creando visitantes...')
  await prisma.visitante.create({
    data: { unidadId: u1.id, nombres: 'Andrea', apellidos: 'Salas', documentoIdentidad: '5566778', fechaVisita: new Date(), estado: 'PROGRAMADA' }
  })

  await prisma.visitante.create({
    data: { unidadId: u2.id, nombres: 'Delivery', apellidos: 'PedidosYa', documentoIdentidad: 'DELIV-001', fechaVisita: new Date(), estado: 'FINALIZADA', horaEntrada: new Date(), horaSalida: new Date(), notas: 'Dejó paquete' }
  })

  console.log('Creando reservas...')
  await prisma.reserva.create({
    data: { areaComunId: areas[0].id, unidadId: u1.id, fecha: new Date(Date.now() + 86400000), horaInicio: '10:00', horaFin: '12:00', motivo: 'Entrenamiento', estado: 'APROBADA' }
  })

  await prisma.reserva.create({
    data: { areaComunId: areas[2].id, unidadId: u2.id, fecha: new Date(Date.now() + 86400000 * 2), horaInicio: '18:00', horaFin: '22:00', motivo: 'Cumpleaños', estado: 'PENDIENTE' }
  })

  console.log('✅ ¡Base de datos llenada exitosamente!')
}

main().catch(console.error).finally(() => prisma.$disconnect())
