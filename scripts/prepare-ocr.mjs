import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."),
  out = path.join(root, "public", "ocr");
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(
  path.join(root, "node_modules/tesseract.js/dist/worker.min.js"),
  path.join(out, "worker.min.js"),
);
const core = path.join(root, "node_modules/tesseract.js-core");
for (const name of fs.readdirSync(core))
  if (/\.wasm(?:\.js)?$/.test(name))
    fs.copyFileSync(path.join(core, name), path.join(out, name));
const data = path.join(root, "node_modules/@tesseract.js-data/eng");
function find(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const result = find(file);
      if (result) return result;
    } else if (entry.name === "eng.traineddata.gz") return file;
  }
}
const language = find(data);
if (!language) throw new Error("No se encontró el modelo de reconocimiento");
fs.copyFileSync(language, path.join(out, "eng.traineddata.gz"));
console.log(
  "Recursos OCR preparados para procesar fotos sin servicios externos.",
);
