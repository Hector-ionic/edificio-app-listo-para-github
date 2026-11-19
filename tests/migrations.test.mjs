import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Prisma } from "@prisma/client";
import { modules } from "./helpers.mjs";
const root = path.resolve(import.meta.dirname, "../prisma");
const migrations = fs.readdirSync(path.join(root, "migrations"), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();
const run = (db, migration) => db.exec(fs.readFileSync(path.join(root, "migrations", migration, "migration.sql"), "utf8"));
const unit = table => `INSERT INTO "${table}" (id,"numeroNombre",bloque,piso,"tipoUnidad",superficie,dormitorios,banos,estado,"updatedAt") VALUES ('u','101','BLOQUE_A','PISO_1','DEPARTAMENTO',90,2,1,'DESOCUPADO',NOW());`;
const expense = table => `INSERT INTO "${table}" (id,"unidadId",mes,anio,"montoAgua","montoMantenimiento","montoTotal","fechaVencimiento","updatedAt") VALUES ('e','u',9,2026,50,340,390,NOW(),NOW());`;

test("Todas las migraciones crean las tablas descriptivas y restricciones desde una base vacía", async () => {
  const db = new PGlite();
  try {
    for (const migration of migrations) await run(db, migration);
    const schema = fs.readFileSync(path.join(root, "schema.prisma"), "utf8");
    const tables = [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(m => /@@map\("([^"]+)"\)/.exec(m[2])?.[1] ?? m[1]).sort();
    const { rows } = await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name");
    assert.deepEqual(rows.map(r => r.table_name).sort(), tables);
    await db.exec(unit("unidades") + expense("calculos_expensas"));
    await assert.rejects(db.exec(expense("calculos_expensas").replace("'e'", "'dup'")), { code: "23505" });
    await assert.rejects(db.exec(`DELETE FROM "unidades" WHERE id='u'`), { code: "23503" });
    await assert.rejects(db.exec(`UPDATE "unidades" SET "coeficienteExpensas"=0 WHERE id='u'`), { code: "23514" });
    await assert.rejects(db.exec(`INSERT INTO "gastos_comunes" (id,mes,anio,categoria,descripcion,monto,fecha,"updatedAt") VALUES ('g',13,2026,'LIMPIEZA','Servicio',5,NOW(),NOW())`), { code: "23514" });
    const defaults = await db.query(`INSERT INTO "configuracion_expensas" (id,"updatedAt") VALUES ('cfg',NOW()) RETURNING "tarifaAguaM3","montoExpensaBase","tarifaConfirmada"`);
    assert.deepEqual(defaults.rows[0], { tarifaAguaM3: 0, montoExpensaBase: 0, tarifaConfirmada: false });
  } finally { await db.close(); }
});

test("La migración conserva importes y relaciones existentes; añade alquileres y comprobantes sin borrar pagos históricos", async () => {
  const db = new PGlite();
  try {
    for (const migration of migrations.filter(m => m < "20261006000100")) await run(db, migration);
    await db.exec(unit("Unidad") + expense("Expensa") + `
      INSERT INTO "Rol" (id,nombre) VALUES ('rol','PROPIETARIO');
      INSERT INTO "Usuario" (id,nombres,apellidos,email,password,"rolId","updatedAt") VALUES ('user','Ana','Prueba','ana@example.invalid','hash','rol',NOW());
      INSERT INTO "Pago" (id,"expensaId",monto,"metodoPago",validado,"updatedAt") VALUES ('p','e',20,'EFECTIVO',true,NOW());
      INSERT INTO "ConfiguracionFinanciera" (id,"updatedAt") VALUES ('cfg',NOW());
    `);
    for (const migration of migrations.filter(m => m >= "20261006000100")) await run(db, migration);
    assert.equal((await db.query(`SELECT "montoTotal" FROM "calculos_expensas" WHERE id='e'`)).rows[0].montoTotal, 390);
    assert.equal((await db.query(`SELECT "expensaId",monto,validado FROM "pagos_historicos_anteriores" WHERE id='p'`)).rows[0].monto, 20);
    const config = (await db.query(`SELECT "tarifaAguaM3","montoExpensaBase","tarifaConfirmada" FROM "configuracion_expensas" WHERE id='cfg'`)).rows[0];
    assert.deepEqual(config, { tarifaAguaM3: 5, montoExpensaBase: 340, tarifaConfirmada: false });
    await db.exec(`
      INSERT INTO "inquilinos" (id,nombres,apellidos,"documentoIdentidad",telefono,"updatedAt") VALUES ('i','Luis','Prueba','CI1','70000000',NOW());
      INSERT INTO "alquileres" (id,"unidadId","inquilinoId","fechaInicio","responsableExpensas","updatedAt") VALUES ('a','u','i','2026-09-01','INQUILINO',NOW());
      UPDATE "usuarios" SET "inquilinoId"='i' WHERE id='user';
      INSERT INTO "comprobantes_expensas" (id,"expensaId","usuarioId","archivoNombre","archivoTipo","archivoDatos","archivoSha256","updatedAt") VALUES ('c','e','user','recibo.pdf','application/pdf','base64','hash-documento',NOW());
    `);
    await assert.rejects(db.exec(`INSERT INTO "comprobantes_expensas" (id,"expensaId","usuarioId","archivoNombre","archivoTipo","archivoDatos","archivoSha256","updatedAt") VALUES ('dup','e','user','recibo.pdf','application/pdf','base64','hash-documento',NOW())`), { code: "23505" });
    await assert.rejects(db.exec(`UPDATE "alquileres" SET "fechaFin"='2026-08-31' WHERE id='a'`), { code: "23514" });
    await assert.rejects(db.exec(`DELETE FROM "inquilinos" WHERE id='i'`), { code: "23503" });
    assert.equal((await db.query(`SELECT "montoTotal" FROM "calculos_expensas" WHERE id='e'`)).rows[0].montoTotal, 390);
  } finally { await db.close(); }
});

test("El orden de respaldo restaura primero las entidades referenciadas por alquileres, usuarios y comprobantes", () => {
  const { orderedBackupModels } = modules()("lib/backups.ts");
  const models = orderedBackupModels();
  const position = new Map(models.map((m, i) => [m.name, i]));
  for (const model of models) for (const field of model.fields.filter(f => f.relationFromFields?.length)) assert.ok(position.get(field.type) < position.get(model.name), model.name + " depende de " + field.type);
  assert.equal(models.length, Prisma.dmmf.datamodel.models.length);
  assert.equal(models.find(m => m.name === "Expensa").dbName, "calculos_expensas");
});
