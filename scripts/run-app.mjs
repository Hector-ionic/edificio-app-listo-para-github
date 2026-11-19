import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
const require = createRequire(import.meta.url);
const mode = process.argv[2] === "start" ? "start" : "dev",
  extra = process.argv.slice(3);
process.env.NODE_ENV = mode === "start" ? "production" : "development";
loadEnvConfig(process.cwd(), mode === "dev", { info() {}, error() {} });
const index = extra.findIndex((x) => x === "--port" || x === "-p");
const port = index >= 0 ? extra[index + 1] : process.env.PORT || "3000";
const env = {
  ...process.env,
  PORT: port,
  APP_INTERNAL_URL: process.env.APP_INTERNAL_URL || "http://127.0.0.1:" + port,
};
const server = spawn(
  process.execPath,
  [require.resolve("next/dist/bin/next"), mode, ...extra],
  { stdio: "inherit", env, windowsHide: true },
);
const worker = spawn(process.execPath, ["scripts/automation-worker.mjs"], {
  stdio: "inherit",
  env,
  windowsHide: true,
});
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  server.kill();
  worker.kill();
  process.exitCode = typeof code === "number" ? code : 0;
}
server.on("exit", stop);
worker.on("exit", (code) => {
  if (!stopping) stop(code || 1);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => stop(0));
