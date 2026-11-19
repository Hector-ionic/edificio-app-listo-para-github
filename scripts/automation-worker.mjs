import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import { createHmac } from "node:crypto";
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production", {
  info() {},
  error() {},
});
const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
const token =
  process.env.AUTOMATION_TOKEN ||
  (secret
    ? createHmac("sha256", secret)
        .update("edificio-automation-v1")
        .digest("hex")
    : null);
if (!token) throw new Error("Configura AUTH_SECRET o AUTOMATION_TOKEN");
const root =
  process.env.APP_INTERNAL_URL ||
  "http://127.0.0.1:" + (process.env.PORT || "3000");
let stopped = false,
  timer;
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stopped = true;
    clearTimeout(timer);
  });
console.log("Motor de automatizaciones iniciado.");
async function tick() {
  try {
    const response = await fetch(
      new URL("/api/interno/automatizaciones", root),
      {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        signal: AbortSignal.timeout(110000),
      },
    );
    if (!response.ok)
      console.error(
        "El motor no pudo ejecutar el ciclo. HTTP " + response.status,
      );
    else {
      const result = await response.json();
      if (result.procesadas)
        console.log(
          new Date().toISOString() +
            ": " +
            result.procesadas +
            " tareas procesadas.",
        );
    }
  } catch (error) {
    if (!stopped) console.error("Motor pendiente de conexión: " + error.name);
  }
  if (!stopped) timer = setTimeout(tick, 60000);
}
timer = setTimeout(tick, 5000);
