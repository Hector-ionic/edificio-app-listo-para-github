from __future__ import annotations

import argparse
import re
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageBreak,
    PageTemplate,
    Paragraph,
    Preformatted,
)


SOURCE = Path(__file__).with_name("MANUAL_INSTALACION.md")
TEAL = colors.HexColor("#116773")
INK = colors.HexColor("#1C2830")
MUTED = colors.HexColor("#63747A")
PALE = colors.HexColor("#EAF3F4")


def inline_markup(text: str) -> str:
    text = escape(text)
    text = re.sub(r"`([^`]+)`", r'<font name="Courier" color="#116773">\1</font>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", text)
    return text


def draw_page(canvas, doc):
    canvas.saveState()
    width, height = letter
    canvas.setFillColor(TEAL)
    canvas.rect(0, height - 0.12 * inch, width, 0.12 * inch, fill=1, stroke=0)
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(0.78 * inch, 0.42 * inch, "Proyecto de Grado PDG-012 | HABINEXO")
    canvas.drawRightString(width - 0.78 * inch, 0.42 * inch, f"Página {doc.page}")
    canvas.restoreState()


def create_pdf(output: Path):
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="DocTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=22,
        leading=27, textColor=INK, alignment=TA_LEFT, spaceAfter=12, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="Subtitle", parent=styles["Normal"], fontName="Helvetica", fontSize=10,
        leading=15, textColor=MUTED, spaceAfter=14,
    ))
    styles.add(ParagraphStyle(
        name="Section", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=14,
        leading=18, textColor=TEAL, spaceBefore=8, spaceAfter=7, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="Subsection", parent=styles["Heading3"], fontName="Helvetica-Bold", fontSize=11,
        leading=14, textColor=INK, spaceBefore=7, spaceAfter=5, keepWithNext=True,
    ))
    styles.add(ParagraphStyle(
        name="BodyTextCustom", parent=styles["BodyText"], fontName="Helvetica", fontSize=9.3,
        leading=13.5, textColor=INK, spaceAfter=5, alignment=TA_LEFT,
    ))
    styles.add(ParagraphStyle(
        name="ListText", parent=styles["BodyTextCustom"], leftIndent=18,
        firstLineIndent=-15, bulletIndent=2, spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="CodeText", fontName="Courier", fontSize=8.2, leading=11,
        leftIndent=10, rightIndent=8, backColor=PALE, borderColor=colors.HexColor("#D2E3E5"),
        borderWidth=0.6, borderPadding=7, spaceBefore=3, spaceAfter=8,
    ))

    output.parent.mkdir(parents=True, exist_ok=True)
    doc = BaseDocTemplate(
        str(output), pagesize=letter, title="Manual de instalación de HABINEXO",
        author="Proyecto de Grado PDG-012", leftMargin=0.78 * inch,
        rightMargin=0.78 * inch, topMargin=0.68 * inch, bottomMargin=0.7 * inch,
    )
    frame = Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="normal")
    doc.addPageTemplates([PageTemplate(id="main", frames=frame, onPage=draw_page)])

    story = []
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    in_code = False
    code_lines: list[str] = []
    first_title = True
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("```"):
            if in_code:
                story.append(Preformatted("\n".join(code_lines), styles["CodeText"], maxLineLength=105))
                code_lines = []
                in_code = False
            else:
                in_code = True
            continue
        if in_code:
            code_lines.append(line)
            continue
        if not stripped:
            continue
        if stripped.startswith("# "):
            story.append(Paragraph(inline_markup(stripped[2:]), styles["DocTitle"]))
            if first_title:
                story.append(Paragraph("Guía para preparar una instalación local y publicar el sistema desde GitHub hacia Vercel", styles["Subtitle"]))
                first_title = False
            continue
        if stripped.startswith("## "):
            heading = stripped[3:]
            if heading == "Publicación desde GitHub en Vercel":
                story.append(PageBreak())
            story.append(Paragraph(inline_markup(heading), styles["Section"]))
            continue
        if stripped.startswith("### "):
            story.append(Paragraph(inline_markup(stripped[4:]), styles["Subsection"]))
            continue
        numbered = re.match(r"^(\d+)\.\s+(.*)$", stripped)
        if numbered:
            story.append(Paragraph(inline_markup(numbered.group(2)), styles["ListText"], bulletText=f"{numbered.group(1)}."))
            continue
        if stripped.startswith("- "):
            story.append(Paragraph(inline_markup(stripped[2:]), styles["ListText"], bulletText="•"))
            continue
        story.append(Paragraph(inline_markup(stripped), styles["BodyTextCustom"]))
    if in_code and code_lines:
        story.append(Preformatted("\n".join(code_lines), styles["CodeText"], maxLineLength=105))
    doc.build(story)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path(__file__).with_name("Manual_de_instalacion_HABINEXO.pdf"))
    create_pdf(parser.parse_args().output)
