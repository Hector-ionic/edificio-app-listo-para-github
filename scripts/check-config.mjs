import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
loadEnvConfig(
  process.cwd(),
  process.argv.includes("--production") ? false : true,
  { info() {}, error() {} },
);
const validUrl = (key, protocols) => {
  try {
    return protocols.includes(new URL(process.env[key]).protocol);
  } catch {
    return false;
  }
};
const result = {
  database: validUrl("DATABASE_URL", ["postgres:", "postgresql:"]),
  auth: !!(process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET),
  appUrl: validUrl("NEXT_PUBLIC_APP_URL", ["http:", "https:"]),
  smtp: !!(process.env.SMTP_USER && process.env.SMTP_PASS),
  backupKey: /^[a-f0-9]{64}$/i.test(process.env.BACKUP_ENCRYPTION_KEY || ""),
  backupStorage: !process.env.VERCEL || !!process.env.BLOB_READ_WRITE_TOKEN,
  cron: !process.env.VERCEL || !!process.env.CRON_SECRET,
};
console.log(JSON.stringify(result, null, 2));
if (!result.database || !result.auth || !result.appUrl || !result.backupKey || !result.backupStorage || !result.cron)
  process.exitCode = 1;
