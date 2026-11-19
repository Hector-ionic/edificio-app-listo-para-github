import { PDFDocument, StandardFonts } from "pdf-lib";
export async function accountReportPdf(lines:string[]) {
  const doc=await PDFDocument.create();const font=await doc.embedFont(StandardFonts.Helvetica);
  let page=doc.addPage(),y=790;
  for(const text of lines) {
    const clean=text.replace(/[^\x20-\x7e\xa0-\xff]/g," ");
    for(let i=0;i<clean.length;i+=90) {
      if(y<50){page=doc.addPage();y=790;}
      page.drawText(clean.slice(i,i+90),{x:40,y,size:10,font});y-=15;
    }
  }
  return new Uint8Array(await doc.save());
}
