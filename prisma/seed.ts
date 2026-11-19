import { config } from 'dotenv'
import { resolve } from 'path'

// Cargar .env.local primero (tiene prioridad)
config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL
})
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  
  // Hash de contraseña genérica
  const hashedPassword = await bcrypt.hash('password123', 10)

  // 1. Crear Rol ADMIN
  const rolAdmin = await prisma.rol.upsert({
    where: { nombre: 'ADMIN' },
    update: {},
    create: {
      nombre: 'ADMIN',
      descripcion: 'Administrador del sistema',
    },
  })
  console.log('✅ Rol ADMIN creado:', rolAdmin.id)

  // 2. Crear Rol PROPIETARIO
  const rolPropietario = await prisma.rol.upsert({
    where: { nombre: 'PROPIETARIO' },
    update: {},
    create: {
      nombre: 'PROPIETARIO',
      descripcion: 'Propietario de unidad',
    },
  })
  console.log('✅ Rol PROPIETARIO creado:', rolPropietario.id)

  // 3. Crear Rol GUARDIA
  const rolGuardia = await prisma.rol.upsert({
    where: { nombre: 'GUARDIA' },
    update: {},
    create: {
      nombre: 'GUARDIA',
      descripcion: 'Guardia de seguridad / Portero',
    },
  })
  console.log('✅ Rol GUARDIA creado:', rolGuardia.id)

  // 3. Crear Usuario Admin
  const admin = await prisma.usuario.upsert({
    where: { email: 'admin@edificio.com' },
    update: {},
    create: {
      email: 'admin@edificio.com',
      password: hashedPassword,
      nombres: 'Administrador',
      apellidos: 'Principal',
      rolId: rolAdmin.id,
      activo: true,
    },
  })
  console.log('✅ Usuario admin creado:', admin.email)

  // 4. Crear Usuario Propietario
  const propUser = await prisma.usuario.upsert({
    where: { email: 'propietario@edificio.com' },
    update: {},
    create: {
      email: 'propietario@edificio.com',
      password: hashedPassword,
      nombres: 'Juan',
      apellidos: 'Pérez',
      rolId: rolPropietario.id,
      activo: true,
    },
  })
  console.log('✅ Usuario propietario creado:', propUser.email)

  // 5. Crear Usuario Guardia
  const guardia = await prisma.usuario.upsert({
    where: { email: 'guardia@edificio.com' },
    update: {},
    create: {
      email: 'guardia@edificio.com',
      password: hashedPassword,
      nombres: 'Guardia',
      apellidos: 'Seguridad',
      rolId: rolGuardia.id,
      activo: true,
    },
  })
  console.log('✅ Usuario guardia creado:', guardia.email)

  // 5. Crear Unidad de prueba
  const unidad = await prisma.unidad.upsert({
    where: { numeroNombre: 'A-101' },
    update: {},
    create: {
      numeroNombre: 'A-101',
      bloque: 'BLOQUE_A',
      piso: 'PISO_1',
      tipoUnidad: 'DEPARTAMENTO',
      superficie: 75.5,
      dormitorios: 2,
      banos: 1,
      tieneBalcon: true,
      tieneParqueo: true,
      numeroParqueo: 'P-01',
      estado: 'HABITADO_PROPIETARIO',
    }
  })
  console.log('✅ Unidad A-101 creada')

  // 6. Vincular al perfil de Propietario y su unidad
  const propietario = await prisma.propietario.upsert({
    where: { documentoIdentidad: '1234567' },
    update: { usuario: { connect: { id: propUser.id } } },
    create: {
      nombres: 'Juan',
      apellidos: 'Pérez',
      documentoIdentidad: '1234567',
      genero: 'MASCULINO',
      telefono: '555-1234',
      email: 'propietario@edificio.com',
      usuario: { connect: { id: propUser.id } },
    },
  })
  console.log('✅ Propietario Juan Pérez creado')

  // 7. Vincular propietario con unidad
  await prisma.propietarioUnidad.upsert({
    where: { propietarioId_unidadId: { propietarioId: propietario.id, unidadId: unidad.id } },
    update: {},
    create: {
      propietarioId: propietario.id,
      unidadId: unidad.id,
      cantidadHabitantes: 3,
      fechaAdquisicion: new Date('2022-01-15'),
    }
  })
  console.log('✅ Unidad A-101 asignada a Juan Pérez')

  // 8. Crear Area Común de prueba
  await prisma.areaComun.upsert({
    where: { id: 'area-salon' },
    update: {},
    create: {
      id: 'area-salon',
      nombre: 'Salón de Eventos',
      descripcion: 'Salón para celebraciones y reuniones',
      capacidadMax: 50,
      horaInicio: '08:00',
      horaFin: '22:00',
      activa: true,
    }
  })
  console.log('✅ Área común: Salón de Eventos creada')

  // 9. Crear comunicado de prueba
  await prisma.comunicado.create({
    data: {
      titulo: 'Bienvenido a Habinexo',
      contenido: 'Este es el sistema de gestión del edificio. Aquí encontrarás información sobre reservas, comunicados y más.',
      prioridad: 'ALTA',
      activo: true,
    }
  }).catch(() => { /* Ignorar si ya existe */ })
  console.log('✅ Comunicado de bienvenida creado')

  console.log('\n========================================')
  console.log('🎉 SEED COMPLETADO EXITOSAMENTE')
  console.log('========================================')
  console.log('Credenciales de acceso:')
  console.log('  Admin: admin@edificio.com / password123')
  console.log('  Propietario: propietario@edificio.com (o CI: 1234567) / password123')
  console.log('  Guardia: guardia@edificio.com / password123')
  console.log('========================================')
}

main()
  .catch((e) => {
    console.error('❌ Error en seed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pool.end()
  })
