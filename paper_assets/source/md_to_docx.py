"""Builds the Word version of the finals paper from its Markdown source.

usage: python paper_assets/source/md_to_docx.py Kestrel_Run_Game_Development_Paper.md Kestrel_Run_Game_Development_Paper.docx

Handles the Markdown the paper uses: #/##/### headings, paragraphs, - bullets, 1. numbered items,
pipe tables, images, *caption* lines, and inline **bold**, *italic* and `code`.
"""
import pathlib
import re
import sys

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

SRC = pathlib.Path(sys.argv[1])
OUT = pathlib.Path(sys.argv[2])
BASE = SRC.parent
ACCENT = RGBColor(0x1F, 0x3A, 0x5F)
INLINE = re.compile(r'(\*\*.+?\*\*|`.+?`|\*.+?\*)')

doc = Document()
section = doc.sections[0]
section.orientation = WD_ORIENT.PORTRAIT
section.page_width, section.page_height = Inches(8.5), Inches(11)
for side in ('left_margin', 'right_margin', 'top_margin', 'bottom_margin'):
    setattr(section, side, Inches(1))
TEXT_WIDTH = Inches(6.5)

normal = doc.styles['Normal']
normal.font.name = 'Calibri'
normal.font.size = Pt(11)
normal.paragraph_format.space_after = Pt(6)
for name, size in (('Title', 24), ('Heading 1', 16), ('Heading 2', 13)):
    st = doc.styles[name]
    st.font.name = 'Calibri'
    st.font.size = Pt(size)
    st.font.bold = True
    st.font.color.rgb = ACCENT


def add_field(paragraph, instr):
    run = paragraph.add_run()
    for tag, text in (('begin', None), (None, instr), ('end', None)):
        if tag:
            el = OxmlElement('w:fldChar')
            el.set(qn('w:fldCharType'), tag)
        else:
            el = OxmlElement('w:instrText')
            el.set(qn('xml:space'), 'preserve')
            el.text = text
        run._r.append(el)


header = section.header.paragraphs[0]
header.text = 'Kestrel Run | Game Development Document (IT2012)'
header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
header.runs[0].font.size = Pt(9)
footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.CENTER
footer.add_run('Draft — Page ').font.size = Pt(9)
add_field(footer, 'PAGE')


def add_inline(paragraph, text, bold=False, size=None):
    for part in INLINE.split(text):
        if not part:
            continue
        if part.startswith('**') and part.endswith('**'):
            run = paragraph.add_run(part[2:-2])
            run.bold = True
        elif part.startswith('`') and part.endswith('`'):
            run = paragraph.add_run(part[1:-1])
            run.font.name = 'Consolas'
            run.font.size = Pt(9.5)
        elif part.startswith('*') and part.endswith('*') and len(part) > 2:
            run = paragraph.add_run(part[1:-1])
            run.italic = True
        else:
            run = paragraph.add_run(part)
        if bold:
            run.bold = True
        if size and not run.font.size:
            run.font.size = size


def shade(cell, hex_fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement('w:shd')
    shd.set(qn('w:val'), 'clear')
    shd.set(qn('w:color'), 'auto')
    shd.set(qn('w:fill'), hex_fill)
    tc_pr.append(shd)


def add_table(rows):
    cells = [[c.strip() for c in r.strip().strip('|').split('|')] for r in rows]
    header_row, body = cells[0], cells[2:]
    has_header = any(header_row)
    data = ([header_row] if has_header else []) + body
    table = doc.add_table(rows=len(data), cols=len(header_row))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for r, row in enumerate(data):
        for c, text in enumerate(row):
            cell = table.cell(r, c)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(2)
            is_head = has_header and r == 0
            add_inline(p, text, bold=is_head, size=Pt(9.5))
            if is_head:
                shade(cell, 'DCE6F0')
            elif not has_header and c == 0:
                for run in p.runs:
                    run.bold = True
    doc.add_paragraph()


lines = SRC.read_text(encoding='utf-8').split('\n')
i = 0
while i < len(lines):
    line = lines[i].rstrip()
    if line.startswith('|'):
        block = []
        while i < len(lines) and lines[i].startswith('|'):
            block.append(lines[i])
            i += 1
        add_table(block)
        continue
    if not line or line == '---':
        pass
    elif line.startswith('# '):
        doc.add_paragraph(line[2:], style='Title')
    elif line.startswith('## '):
        doc.add_paragraph(line[3:], style='Heading 1')
    elif line.startswith('### '):
        doc.add_paragraph(line[4:], style='Heading 2')
    elif m := re.match(r'!\[(.*?)\]\((.+?)\)', line):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(str(BASE / m.group(2)), width=TEXT_WIDTH)
    elif line.startswith('- '):
        add_inline(doc.add_paragraph(style='List Bullet'), line[2:])
    elif m := re.match(r'\d+\. (.*)', line):
        add_inline(doc.add_paragraph(style='List Number'), m.group(1))
    elif line.startswith('*') and line.endswith('*') and not line.startswith('**'):
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(line[1:-1])
        run.italic = True
        run.font.size = Pt(9.5)
    else:
        add_inline(doc.add_paragraph(), line)
    i += 1

doc.save(OUT)
print('saved', OUT)
