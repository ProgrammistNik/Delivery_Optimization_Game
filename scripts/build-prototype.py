from pathlib import Path
from tempfile import TemporaryDirectory
import html
import re
from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Image
from reportlab.lib.pagesizes import A4

root=Path(__file__).resolve().parents[1]
source=(root/'docs/design/prototype-v0.6.md').read_text()
with TemporaryDirectory() as temp:
    for name,weight in [('Golos',400),('GolosBold',600)]:
        p=Path(temp)/(name+'.ttf')
        instantiateVariableFont(Font(str(root/'site/assets/golos.ttf')),{'wght':weight},inplace=True).save(str(p))
        pdfmetrics.registerFont(TTFont(name,str(p)))
base=ParagraphStyle('body',fontName='Golos',fontSize=10,leading=14,spaceAfter=8,textColor=colors.HexColor('#162d39'))
head=ParagraphStyle('head',parent=base,fontName='GolosBold',fontSize=15,leading=20,spaceBefore=14,spaceAfter=10,keepWithNext=True)
title=ParagraphStyle('title',parent=head,fontSize=26,leading=31)
story=[]
body=[]
for line in source.splitlines():
    if not line:continue
    if line.startswith('# '):tag,style,text='h1',title,line[2:]
    elif line.startswith('## '):tag,style,text='h2',head,line[3:]
    else:tag,style,text='p',base,line
    clean=html.escape(text)
    linked=re.sub(r'https://[^ <]+',lambda m:'<a href="'+m[0]+'">'+m[0]+'</a>',clean)
    body.append('<'+tag+'>'+linked+'</'+tag+'>')
    story.append(Paragraph(clean.replace('θ','theta').replace('Δ','delta'),style))
    if line.startswith('Я вернул'):
        story.append(Paragraph('<link href="https://programmistnik.github.io/Delivery_Optimization_Game/game/" color="#a23f18">Открыть игру</link>',base))
    if line.startswith('Отдельные генераторы'):story.append(Spacer(1,6))
plan=root/'site/assets/screens/duel-decision.png'
if plan.exists():
    body+=['<h2>Решение игрока в отжиге</h2><img src="assets/screens/duel-decision.png" alt="Игрок сравнивает маршрут и выполняет правило принятия">','<h2>Рабочий экран</h2><img src="assets/screens/duel-battle.png" alt="Автоматическая атака дронов"><p>Снимок реального прохождения дуэли.</p>','<h2>Планирование поставок</h2><img src="assets/screens/duel-supply.png" alt="План снабжения и маршруты дронов">']
    story.append(Paragraph('Решение игрока в отжиге',head))
    from PIL import Image as RasterImage
    with RasterImage.open(plan) as im:w,h=im.size
    scale=min(500/w,320/h)
    story.append(Image(str(plan),width=w*scale,height=h*scale))
    story.append(Paragraph('Шаг отжига меняет реальный план атаки.',base))
def footer(c,doc):
    c.setFont('Golos',8)
    c.drawString(42,24,'Точная доставка. Прототип 0.6. Соколов Н. К.')
    c.drawRightString(A4[0]-42,24,str(doc.page))
doc=SimpleDocTemplate(str(root/'site/prototype-v0.6.pdf'),pagesize=A4,leftMargin=42,rightMargin=42,topMargin=34,bottomMargin=46,title='Точная доставка. Прототип 0.6',author='Соколов Никита Константинович')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
page='''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Точная доставка · Прототип 0.6</title>
<link rel="icon" href="assets/icon.svg">
<link rel="stylesheet" href="style.css">
<style>.prototype{max-width:900px;margin:auto;padding:32px 24px}.prototype h2{margin-top:36px}.prototype img{width:100%;height:auto;border:1px solid #cad4da;border-radius:8px}.prototype p{line-height:1.65}.prototype .actions{margin:24px 0}</style>
</head>
<body>
<header class="site-header">
<a class="brand" href="./">Точная доставка</a>
<nav aria-label="Навигация">
<a href="game/">Играть</a>
<a href="./">Мини-ГДД 1.0</a>
<a href="https://github.com/ProgrammistNik/Delivery_Optimization_Game">Репозиторий</a>
</nav>
</header>
<main class="prototype">
<div class="actions">
<a class="button primary" href="game/">Открыть прототип</a>
<a class="button" href="prototype-v0.6.pdf">Скачать описание в PDF</a>
</div>'''
page+=''.join(body)+'<p><a href="assets/screens/duel-battle.png">Полный экран на компьютере</a> · <a href="assets/screens/duel-mobile.png">Экран на телефоне</a></p></main></body></html>'
(root/'site/prototype.html').write_text(page)
print('Prototype page and PDF created')

