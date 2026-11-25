from __future__ import annotations

import re
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "docs" / "MANUAL_USUARIO.md"
OUTPUT = ROOT / "docs" / "presentacion" / "Manual_de_usuario_HABINEXO.docx"

INK = "172B35"
TEAL = "165E69"
PALE = "EAF2F4"
PALE_ALT = "F6F8F9"
GRID = "D3DEE2"
MUTED = "60727A"
FONT = "Aptos"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=110, start=120, bottom=110, end=120) -> None:
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    margins = tc_pr.first_child_found_in("w:tcMar")
    if margins is None:
        margins = OxmlElement("w:tcMar")
        tc_pr.append(margins)
    for margin, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = margins.find(qn(f"w:{margin}"))
        if node is None:
            node = OxmlElement(f"w:{margin}")
            margins.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_cell_borders(cell, color=GRID, size="6") -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    borders = tc_pr.first_child_found_in("w:tcBorders")
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tc_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = f"w:{edge}"
        element = borders.find(qn(tag))
        if element is None:
            element = OxmlElement(tag)
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), size)
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), color)


def prevent_row_split(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def repeat_table_header(row) -> None:
    tr_pr = row._tr.get_or_add_trPr()
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    tr_pr.append(header)


def set_run_font(run, size=None, bold=None, color=INK, name=FONT) -> None:
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if bold is not None:
        run.bold = bold
    run.font.color.rgb = RGBColor.from_string(color)


def add_inline(paragraph, text: str, size=10.5, color=INK) -> None:
    for part in re.split(r"(\*\*.*?\*\*|`[^`]+`)", text):
        if not part:
            continue
        if part.startswith("**") and part.endswith("**"):
            run = paragraph.add_run(part[2:-2])
            set_run_font(run, size, bold=True, color=color)
        elif part.startswith("`") and part.endswith("`"):
            run = paragraph.add_run(part[1:-1])
            set_run_font(run, size, color=TEAL, name="Aptos Mono")
        else:
            run = paragraph.add_run(part)
            set_run_font(run, size, color=color)


def add_page_field(paragraph) -> None:
    run = paragraph.add_run()
    set_run_font(run, 9, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    value = OxmlElement("w:t")
    value.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for node in (begin, instruction, separate, value, end):
        run._r.append(node)


def add_toc_field(paragraph) -> None:
    run = paragraph.add_run()
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = ' TOC \\o "1-2" \\h \\z \\u '
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    text = OxmlElement("w:t")
    text.text = "Actualice la tabla de contenido en Word si cambia la paginación."
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    for node in (begin, instruction, separate, text, end):
        run._r.append(node)


def add_markdown_table(doc: Document, rows: list[list[str]]) -> None:
    if not rows:
        return
    column_count = max(len(row) for row in rows)
    table = doc.add_table(rows=len(rows), cols=column_count)
    table.autofit = False
    total_width = Inches(6.9)
    table_width = total_width / column_count
    for row_index, row_values in enumerate(rows):
        row = table.rows[row_index]
        prevent_row_split(row)
        if row_index == 0:
            repeat_table_header(row)
        for col_index in range(column_count):
            cell = row.cells[col_index]
            cell.width = table_width
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            set_cell_margins(cell, top=80, bottom=80)
            set_cell_borders(cell)
            value = row_values[col_index] if col_index < len(row_values) else ""
            paragraph = cell.paragraphs[0]
            paragraph.paragraph_format.space_after = Pt(1)
            paragraph.paragraph_format.line_spacing = 1.0
            add_inline(paragraph, value, size=8.9, color="FFFFFF" if row_index == 0 else INK)
            if row_index == 0:
                for run in paragraph.runs:
                    run.bold = True
                set_cell_shading(cell, TEAL)
            elif row_index % 2 == 0:
                set_cell_shading(cell, PALE_ALT)
            else:
                set_cell_shading(cell, "FFFFFF")
    doc.add_paragraph().paragraph_format.space_after = Pt(2)


def markdown_rows(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def configure_styles(doc: Document) -> None:
    section = doc.sections[0]
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.72)
    section.left_margin = Inches(0.8)
    section.right_margin = Inches(0.8)
    section.header_distance = Inches(0.35)
    section.footer_distance = Inches(0.35)
    section.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    normal.font.name = FONT
    normal._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    normal.font.size = Pt(10.5)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.12

    for name, size, before, after in (
        ("Heading 1", 15, 13, 6),
        ("Heading 2", 12, 9, 4),
        ("Heading 3", 11, 7, 3),
    ):
        style = doc.styles[name]
        style.font.name = FONT
        style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string("000000")
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.widow_control = True

    header = section.header.paragraphs[0]
    header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    header.paragraph_format.space_after = Pt(3)
    run = header.add_run("HABINEXO  |  MANUAL DE USUARIO")
    set_run_font(run, 8.5, bold=True, color=MUTED)

    footer = section.footer.paragraphs[0]
    footer.paragraph_format.tab_stops.add_tab_stop(Inches(6.85), WD_TAB_ALIGNMENT.RIGHT)
    run = footer.add_run("Control de expensas y gestión residencial\t")
    set_run_font(run, 8.5, color=MUTED)
    add_page_field(footer)

    settings = doc.settings._element
    update_fields = settings.find(qn("w:updateFields"))
    if update_fields is None:
        update_fields = OxmlElement("w:updateFields")
        settings.append(update_fields)
    update_fields.set(qn("w:val"), "true")


def add_cover(doc: Document, title: str, subtitle: str, version: str, date: str) -> None:
    section = doc.sections[0]
    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(105)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run("HABINEXO")
    set_run_font(run, 16, bold=True, color=TEAL)

    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(55)
    paragraph.paragraph_format.space_after = Pt(9)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run(title)
    set_run_font(run, 30, bold=True, color="000000")

    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_after = Pt(24)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run(subtitle)
    set_run_font(run, 15, color=INK)

    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(24)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run("ADMINISTRACIÓN  ·  COPROPIETARIOS  ·  INQUILINOS  ·  PORTERÍA")
    set_run_font(run, 9, bold=True, color=MUTED)

    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(95)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run(f"{version}     |     {date}")
    set_run_font(run, 10, color=MUTED)

    paragraph = doc.add_paragraph()
    paragraph.paragraph_format.space_before = Pt(4)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = paragraph.add_run("Documento de consulta independiente")
    set_run_font(run, 9, color=MUTED)
    paragraph.add_run().add_break(WD_BREAK.PAGE)


def build() -> Path:
    lines = SOURCE.read_text(encoding="utf-8").splitlines()
    title = "Manual de usuario"
    subtitle = "Control de expensas y gestión residencial"
    version = "Versión 1.0"
    date = "25 de noviembre de 2026"
    for line in lines[:12]:
        if line.startswith("# "):
            title = line[2:].strip()
        elif line.startswith("## ") and not re.match(r"## \d+\.", line):
            subtitle = line[3:].strip()
        elif line.startswith("**Versión:**"):
            version = line.replace("**", "").strip()
        elif line.startswith("**Fecha:**"):
            date = line.replace("**", "").strip()
    start = next(i for i, line in enumerate(lines) if line.startswith("## 1."))
    intro = next(
        line.strip()
        for line in lines[:start]
        if line.strip() and not line.startswith(("#", "**"))
    )

    doc = Document()
    configure_styles(doc)
    add_cover(doc, title, subtitle, version, date)

    intro_heading = doc.add_paragraph()
    intro_heading.paragraph_format.space_before = Pt(2)
    intro_heading.paragraph_format.space_after = Pt(7)
    run = intro_heading.add_run("Cómo usar esta guía")
    set_run_font(run, 16, bold=True, color="000000")
    intro_paragraph = doc.add_paragraph()
    add_inline(intro_paragraph, intro)
    p = doc.add_paragraph(
        "El índice se puede actualizar en Microsoft Word con clic derecho → Actualizar campos. "
        "La copia PDF incluida con el sistema ya lleva el índice generado."
    )
    for run in p.runs:
        set_run_font(run, 9, color=MUTED)
    toc_heading = doc.add_paragraph()
    toc_heading.paragraph_format.space_before = Pt(12)
    toc_heading.paragraph_format.space_after = Pt(6)
    run = toc_heading.add_run("Contenido")
    set_run_font(run, 16, bold=True, color="000000")
    toc = doc.add_paragraph()
    add_toc_field(toc)
    doc.add_page_break()

    content = lines[start:]
    i = 0
    while i < len(content):
        raw = content[i].rstrip()
        line = raw.strip()
        if not line or line == "---":
            i += 1
            continue

        if line.startswith("|"):
            rows: list[list[str]] = []
            while i < len(content) and content[i].strip().startswith("|"):
                cells = markdown_rows(content[i])
                if all(re.fullmatch(r":?-{2,}:?", cell.replace(" ", "")) for cell in cells):
                    i += 1
                    continue
                rows.append(cells)
                i += 1
            add_markdown_table(doc, rows)
            continue

        if line.startswith("## "):
            heading = line[3:].strip()
            paragraph = doc.add_heading(heading, level=1)
            paragraph.paragraph_format.keep_with_next = True
            i += 1
            continue

        if line.startswith("### "):
            paragraph = doc.add_heading(line[4:].strip(), level=2)
            paragraph.paragraph_format.keep_with_next = True
            i += 1
            continue

        if line.startswith("#### "):
            paragraph = doc.add_heading(line[5:].strip(), level=3)
            paragraph.paragraph_format.keep_with_next = True
            i += 1
            continue

        if line.startswith("- [ ] "):
            paragraph = doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.18)
            paragraph.paragraph_format.first_line_indent = Inches(-0.18)
            add_inline(paragraph, "□ " + line[6:])
            i += 1
            continue

        if line.startswith("- "):
            paragraph = doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.22)
            paragraph.paragraph_format.first_line_indent = Inches(-0.18)
            add_inline(paragraph, "• " + line[2:])
            i += 1
            continue

        numbered = re.match(r"^(\d+)\.\s+(.*)$", line)
        if numbered:
            paragraph = doc.add_paragraph()
            paragraph.paragraph_format.left_indent = Inches(0.3)
            paragraph.paragraph_format.first_line_indent = Inches(-0.28)
            add_inline(paragraph, f"{numbered.group(1)}. {numbered.group(2)}")
            i += 1
            continue

        paragraph = doc.add_paragraph()
        add_inline(paragraph, line)
        i += 1

    doc.core_properties.title = "Manual de usuario de HABINEXO"
    doc.core_properties.subject = "Guía independiente de uso por perfil y módulo"
    doc.core_properties.author = "Hector Manuel Calle Salinas"
    doc.core_properties.keywords = "HABINEXO, manual de usuario, gestión residencial"
    doc.save(OUTPUT)
    print(OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    build()
