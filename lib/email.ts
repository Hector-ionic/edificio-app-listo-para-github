import { BRAND } from "@/lib/brand";
import nodemailer from "nodemailer"

// Create reusable transporter object using the default SMTP transport
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER, 
    pass: process.env.SMTP_PASS, 
  },
})

interface SendEmailOptions {
  to: string
  subject: string
  html: string
}

export async function sendEmail({ to, subject, html }: SendEmailOptions) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn("SMTP_USER o SMTP_PASS no están configurados. El correo no se enviará.")
    return false
  }

  try {
    const info = await transporter.sendMail({
      from: `"${BRAND.name}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    })
    console.log("Mensaje enviado: %s", info.messageId)
    return true
  } catch (error) {
    console.error("Error enviando email:", error)
    return false
  }
}

export function buildWelcomeEmail(nombres: string, email: string, documento: string) {
  return `
    <div style="font-family: sans-serif; max-w: 600px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #171717; color: white; padding: 24px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Bienvenido a ${BRAND.name}</h1>
      </div>
      <div style="padding: 24px; background-color: #ffffff; color: #171717;">
        <p>Hola <strong>${nombres}</strong>,</p>
        <p>Tu cuenta como propietario ha sido creada exitosamente. A continuación, te proporcionamos tus credenciales de acceso temporal:</p>
        
        <div style="background-color: #f3f4f6; padding: 16px; border-radius: 6px; margin: 20px 0;">
          <p style="margin: 0 0 8px 0;"><strong>Correo de acceso:</strong> ${email}</p>
          <p style="margin: 0;"><strong>Contraseña temporal:</strong> ${documento}</p>
        </div>
        
        <p>Por tu seguridad, te recomendamos iniciar sesión e ir a tu perfil para cambiar la contraseña.</p>
        
        <div style="text-align: center; margin-top: 32px;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/login" style="background-color: #171717; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Iniciar Sesión</a>
        </div>
      </div>
      <div style="background-color: #f9fafb; padding: 16px; text-align: center; font-size: 12px; color: #6b7280;">
        <p style="margin: 0;">Este es un mensaje automático, por favor no respondas a este correo.</p>
      </div>
    </div>
  `
}

export function buildComunicadoEmail(titulo: string, contenido: string, prioridad: string) {
  const prioridadColor = prioridad === "ALTA" ? "#dc2626" : prioridad === "MEDIA" ? "#f59e0b" : "#22c55e"
  const prioridadLabel = prioridad === "ALTA" ? "🔴 Alta" : prioridad === "MEDIA" ? "🟡 Media" : "🟢 Baja"
  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 8px; overflow: hidden;">
      <div style="background-color: #171717; color: white; padding: 24px; text-align: center;">
        <h1 style="margin: 0; font-size: 24px;">Nuevo Comunicado</h1>
      </div>
      <div style="padding: 24px; background-color: #ffffff; color: #171717;">
        <div style="display: inline-block; background-color: ${prioridadColor}; color: white; padding: 4px 12px; border-radius: 12px; font-size: 12px; font-weight: bold; margin-bottom: 16px;">
          Prioridad: ${prioridadLabel}
        </div>
        <h2 style="margin: 0 0 16px 0;">${titulo}</h2>
        <p style="line-height: 1.6;">${contenido}</p>
        <div style="text-align: center; margin-top: 32px;">
          <a href="${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/dashboard/propietario/comunicados" style="background-color: #171717; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Ver en la App</a>
        </div>
      </div>
      <div style="background-color: #f9fafb; padding: 16px; text-align: center; font-size: 12px; color: #6b7280;">
        <p style="margin: 0;">Este es un mensaje automático de ${BRAND.name}.</p>
      </div>
    </div>
  `
}
