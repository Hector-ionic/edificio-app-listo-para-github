"use client";

import { useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  User,
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Users,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/layout/BrandMark";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BRAND } from "@/lib/brand";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ identificador: "", password: "" });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const result = await signIn("credentials", {
        identificador: formData.identificador,
        password: formData.password,
        redirect: false,
      });
      if (result?.error) {
        setError(
          "No pudimos iniciar sesión. Revisa tu correo o CI y tu contraseña.",
        );
      } else {
        const session = await getSession();
        const role = (session?.user as { role?: string })?.role?.toLowerCase();
        if (role === "admin" || role === "administrador")
          router.push("/dashboard/admin");
        else if (role === "guardia") router.push("/dashboard/guardia");
        else if (role === "inquilino") router.push("/dashboard/inquilino");
        else router.push("/dashboard/propietario");
        router.refresh();
      }
    } catch {
      setError("No se pudo conectar con el sistema. Intenta nuevamente.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <div className="sidebar-brand relative hidden overflow-hidden p-6 text-white md:flex md:w-[40%] md:flex-col md:justify-between lg:w-[48%] lg:p-10 xl:p-14">
        <div
          aria-hidden="true"
          className="absolute -bottom-40 -right-40 h-[36rem] w-[36rem] rounded-full border-[70px] border-white/5"
        />
        <Link href="/" className="relative flex w-fit items-center gap-3">
          <BrandMark className="h-11 w-11 border border-white/20" />
          <span className="text-lg font-bold tracking-[0.12em]">
            {BRAND.name}
          </span>
        </Link>
        <div className="relative py-16">
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-200">
            Control de expensas y gestión residencial
          </p>
          <h1 className="text-4xl font-bold leading-[1.15] tracking-tight xl:text-5xl">
            La información de tu edificio,
            <br />
            <span className="text-teal-200">siempre a mano.</span>
          </h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-teal-50/85">
            Consulta las expensas, conserva tus comprobantes y sigue lo que
            ocurre en los espacios compartidos.
          </p>
          <div className="mt-9 grid grid-cols-2 gap-3">
            {[
              { label: "Control de expensas", icon: ClipboardList },
              { label: "Propietarios e inquilinos", icon: Users },
              { label: "Visitas y accesos", icon: ShieldCheck },
              { label: "Reservas y avisos", icon: CalendarDays },
            ].map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 p-3"
              >
                <Icon className="h-4 w-4 shrink-0 text-teal-200" />
                <span className="text-xs leading-relaxed text-teal-50">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-teal-100/80">
          {BRAND.name} · {new Date().getFullYear()}
        </p>
      </div>
      <div className="app-surface relative flex flex-1 flex-col items-center justify-center px-5 py-12 sm:px-8">
        <div className="absolute right-5 top-5">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-md">
          <Link
            href="/"
            className="mb-10 flex w-fit items-center gap-3 md:hidden"
          >
            <BrandMark className="h-11 w-11" />
            <span className="text-lg font-bold tracking-[0.1em]">
              {BRAND.name}
            </span>
          </Link>
          <div className="rounded-3xl border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8">
            <div className="mb-7 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                Bienvenido a tu portal
              </p>
              <h2 className="text-3xl font-bold tracking-tight">
                Iniciar sesión
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Ingresa con el correo o la cédula registrados por
                administración.
              </p>
            </div>
            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-destructive"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="text-sm leading-relaxed">{error}</p>
              </div>
            )}
            <form
              onSubmit={handleSubmit}
              className="space-y-5"
              aria-busy={isLoading}
            >
              <div className="space-y-2">
                <label
                  htmlFor="identificador"
                  className="text-sm font-semibold"
                >
                  Correo electrónico o CI
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                  <input
                    id="identificador"
                    type="text"
                    autoComplete="username"
                    required
                    placeholder="tu.correo@ejemplo.com o tu CI"
                    value={formData.identificador}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        identificador: e.target.value,
                      })
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground/75 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="password" className="text-sm font-semibold">
                  Contraseña
                </label>
                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="Tu contraseña"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-12 text-sm placeholder:text-muted-foreground/75 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                  />
                  <button
                    type="button"
                    aria-label={
                      showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 rounded-r-xl px-3.5 text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="pt-1 text-right">
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </Link>
                </div>
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60"
              >
                {isLoading ? (
                  "Verificando acceso…"
                ) : (
                  <>
                    Ingresar <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
            <p className="mt-6 border-t border-border pt-4 text-center text-xs leading-relaxed text-muted-foreground">
              ¿Necesitas una cuenta? Solicítala a la administración del
              edificio.
            </p>
          </div>
          {process.env.NODE_ENV !== "production" && (
            <details className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <summary className="cursor-pointer text-xs font-semibold">
                Cuentas del entorno de demostración
              </summary>
              <div className="mt-3 space-y-2 text-xs leading-relaxed">
                <p>
                  <strong>Administración:</strong> admin@edificio.com
                </p>
                <p>
                  <strong>Propietario:</strong> propietario@edificio.com
                </p>
                <p>
                  <strong>Portería:</strong> guardia@edificio.com
                </p>
                <p className="border-t border-amber-300/40 pt-2">
                  Contraseña de demostración: <code>password123</code>
                </p>
              </div>
            </details>
          )}
          <p className="mt-6 text-center text-xs text-muted-foreground">
            {BRAND.tagline}
          </p>
        </div>
      </div>
    </div>
  );
}
