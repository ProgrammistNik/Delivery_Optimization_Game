from pathlib import Path
from tempfile import TemporaryDirectory
import re
import html
from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle, PageBreak
from reportlab.lib.pagesizes import A4

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory() as tmp:
    for name, weight in [('Golos', 400), ('GolosBold', 600)]:
        font = instantiateVariableFont(Font(str(root / 'site/assets/golos.ttf')), {'wght': weight}, inplace=True)
        path = Path(tmp) / (name + '.ttf')
        font.save(str(path))
        pdfmetrics.registerFont(TTFont(name, str(path)))

ink = colors.HexColor('#162d39')
muted = colors.HexColor('#526573')
base = ParagraphStyle('Body', fontName='Golos', fontSize=9.3, leading=12.1, textColor=ink, spaceAfter=6, alignment=TA_LEFT)
heading = ParagraphStyle('Heading', parent=base, fontName='GolosBold', fontSize=13, leading=16, spaceBefore=10, spaceAfter=7, keepWithNext=True)
subheading = ParagraphStyle('Subheading', parent=base, fontName='GolosBold', fontSize=10, leading=13, spaceBefore=5, keepWithNext=True)
small = ParagraphStyle('Small', parent=base, fontSize=8, leading=10.5, textColor=muted)
title = ParagraphStyle('Title', parent=base, fontName='GolosBold', fontSize=25, leading=29, spaceAfter=10)

def para(text, style=base):
    value = html.escape(text)
    value = value.replace('https://i7ok.github.io/play2learn/', '<link href="https://i7ok.github.io/play2learn/" color="#a23f18">Презентация</link>')
    value = value.replace('https://drive.google.com/file/d/1ydpG_eU-zZZLLAR8Ccub1nsFladyH2tg/view', '<link href="https://drive.google.com/file/d/1ydpG_eU-zZZLLAR8Ccub1nsFladyH2tg/view" color="#a23f18">Задание</link>')
    return Paragraph(value, style)

def page_footer(canvas, doc):
    canvas.setStrokeColor(colors.HexColor('#cad4da'))
    canvas.line(36, 34, A4[0] - 36, 34)
    canvas.setFont('Golos', 8)
    canvas.setFillColor(muted)
    canvas.drawString(36, 21, 'Точная доставка. Мини-ГДД 1.0. Соколов Н. К.')
    canvas.drawRightString(A4[0] - 36, 21, str(doc.page))

story = []
lines = (root / 'docs/gdd-v1.md').read_text().splitlines()
table = []
for line in lines:
    if line.startswith('|'):
        cells = [cell.strip() for cell in line.strip('|').split('|')]
        if all(re.fullmatch(r'[-: ]+', cell) for cell in cells):
            continue
        table.append([para(cell, small) for cell in cells])
        continue
    if table:
        t = Table(table, colWidths=[100, 210, A4[0] - 72 - 310], hAlign='LEFT')
        t.setStyle(TableStyle([('VALIGN', (0, 0), (-1, -1), 'TOP'), ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#e4ecef')), ('LINEBELOW', (0, 0), (-1, -1), 0.35, colors.HexColor('#cad4da')), ('LEFTPADDING', (0, 0), (-1, -1), 6), ('TOPPADDING', (0, 0), (-1, -1), 5), ('BOTTOMPADDING', (0, 0), (-1, -1), 3)]))
        story += [t, Spacer(1, 8)]
        table = []
    if not line:
        continue
    if line.startswith('## 3.') or line.startswith('## 5.'):
        story.append(PageBreak())
    if line.startswith('# '):
        story.append(para(line[2:], title))
    elif line.startswith('## '):
        story.append(para(line[3:], heading))
    elif line.startswith('### '):
        story.append(para(line[4:], subheading))
    elif line.startswith('!['):
        image_path = root / 'site/assets/delivery-mockup.png'
        image = Image(str(image_path), width=330, height=330 * 680 / 1120)
        image.hAlign = 'LEFT'
        story.append(image)
    else:
        story.append(para(line, small if line.startswith(('Рисунок ', 'Требования к шагу', 'Версия 1.0:', 'Мини-ГДД.')) else base))

doc = SimpleDocTemplate(str(root / 'site/gdd-v1.pdf'), pagesize=A4, leftMargin=36, rightMargin=36, topMargin=30, bottomMargin=46, title='Точная доставка. Мини-ГДД 1.0', author='Соколов Никита Константинович')
doc.build(story, onFirstPage=page_footer, onLaterPages=page_footer)
print(root / 'site/gdd-v1.pdf')
