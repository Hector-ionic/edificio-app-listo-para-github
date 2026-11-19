import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import sharp from "sharp"
import { createWorker, PSM } from "tesseract.js"

test("El OCR local reconoce una lectura impresa sin enviar la foto a un servicio",async()=>{
 const image=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="180"><rect width="100%" height="100%" fill="white"/><text x="50" y="130" font-family="Arial" font-size="115" fill="black">001234.567</text></svg>')).png().toBuffer()
 const worker=await createWorker("eng",1,{langPath:path.resolve("public/ocr"),cacheMethod:"none"})
 try{
  await worker.setParameters({tessedit_char_whitelist:"0123456789.",tessedit_pageseg_mode:PSM.SINGLE_LINE})
  const {data}=await worker.recognize(image)
  assert.equal(Number(data.text.trim()),1234.567)
 }finally{await worker.terminate()}
})
