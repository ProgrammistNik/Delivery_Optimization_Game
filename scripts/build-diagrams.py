from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from tempfile import TemporaryDirectory
import math

root = Path(__file__).resolve().parents[1]
out = root / 'docs/diagrams'
out.mkdir(exist_ok=True)
with TemporaryDirectory() as temp:
    path = Path(temp) / 'golos.ttf'
    instantiateVariableFont(Font(str(root / 'site/assets/golos.ttf')), {'wght': 400}, inplace=True).save(str(path))
    pdfmetrics.registerFont(TTFont('GolosDiagram', str(path)))

def diagram(name, title, nodes, edges, height=1100):
    width = 800
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="%d" viewBox="0 0 800 %d">' % (height,height), '<rect width="800" height="%d" fill="white"/>' % height, '<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8 Z" fill="#162d39"/></marker></defs>']
    pdf = Canvas(str(out / (name + '.pdf')), pagesize=(595.28,841.89), invariant=1)
    scale = min(555.28 / width, 801.89 / height)
    pdf.translate((595.28 - width * scale) / 2, (841.89 - height * scale) / 2)
    pdf.scale(scale, scale)
    def text(x,y,value,size=16):
        lines=value.split('|')
        for i,line in enumerate(lines):
            yy=y+(i-(len(lines)-1)/2)*20
            parts.append('<text x="%s" y="%s" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif" font-size="%s" fill="#162d39">%s</text>'%(x,yy,size,escape(line)))
            pdf.setFont('GolosDiagram',size)
            pdf.drawCentredString(x,height-yy-5,line)
    text(400,25,title,20)
    pdf.setLineWidth(1.5)
    for points,label,lx,ly in edges:
        parts.append('<polyline points="%s" fill="none" stroke="#162d39" stroke-width="1.5" marker-end="url(#arrow)"/>'%' '.join('%s,%s'%v for v in points))
        p=pdf.beginPath()
        p.moveTo(points[0][0],height-points[0][1])
        for x,y in points[1:]:p.lineTo(x,height-y)
        pdf.drawPath(p)
        a,b=points[-2],points[-1]
        angle=math.atan2(b[1]-a[1],b[0]-a[0])
        p=pdf.beginPath();p.moveTo(b[0],height-b[1])
        for sign in [-1,1]:
            x=b[0]-8*math.cos(angle)+sign*4*math.sin(angle)
            y=b[1]-8*math.sin(angle)-sign*4*math.cos(angle)
            p.lineTo(x,height-y)
        p.close();pdf.drawPath(p,fill=1)
        if label:text(lx,ly,label,14)
    for kind,x,y,w,h,value in nodes:
        pdf.setFillColorRGB(1,1,1)
        if kind=='term':
            parts.append('<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="white" stroke="#162d39" stroke-width="1.5"/>'%(x-w/2,y-h/2,w,h,h/2))
            pdf.roundRect(x-w/2,height-y-h/2,w,h,h/2,fill=1)
        elif kind in ['process','sub']:
            parts.append('<rect x="%s" y="%s" width="%s" height="%s" fill="white" stroke="#162d39" stroke-width="1.5"/>'%(x-w/2,y-h/2,w,h))
            pdf.rect(x-w/2,height-y-h/2,w,h,fill=1)
            if kind=='sub':
                for xx in [x-w/2+12,x+w/2-12]:
                    parts.append('<path d="M%s %s V%s" stroke="#162d39" stroke-width="1.5"/>'%(xx,y-h/2,y+h/2));pdf.line(xx,height-y+h/2,xx,height-y-h/2)
        else:
            if kind=='decision':points=[(x,y-h/2),(x+w/2,y),(x,y+h/2),(x-w/2,y)]
            elif kind=='data':points=[(x-w/2+18,y-h/2),(x+w/2,y-h/2),(x+w/2-18,y+h/2),(x-w/2,y+h/2)]
            else:points=[(x-w/2+18,y-h/2),(x+w/2-18,y-h/2),(x+w/2,y),(x+w/2-18,y+h/2),(x-w/2+18,y+h/2),(x-w/2,y)]
            parts.append('<polygon points="%s" fill="white" stroke="#162d39" stroke-width="1.5"/>'%' '.join('%s,%s'%v for v in points))
            p=pdf.beginPath();p.moveTo(points[0][0],height-points[0][1])
            for xx,yy in points[1:]:p.lineTo(xx,height-yy)
            p.close();pdf.drawPath(p,fill=1)
        pdf.setFillColorRGB(.086,.176,.224)
        text(x,y,value)
    parts.append('</svg>')
    (out/(name+'.svg')).write_text(''.join(parts))
    pdf.setTitle(title);pdf.setAuthor('Соколов Никита Константинович');pdf.showPage();pdf.save()

def N(kind,y,text,x=380,w=310,h=54):return(kind,x,y,w,h,text)
def E(points,label='',x=0,y=0):return(points,label,x,y)
diagram('algorithm-main','Общая схема решения',[
 N('term',85,'Начало',h=42,w=170),N('data',170,'Ввести данные и параметры'),
 N('decision',270,'Данные допустимы?',h=90),
 N('data',270,'Вывести ошибку',x=665,w=210),
 N('sub',390,'Транспортный метод|Схема Т'),N('process',490,'Подготовить допустимые рейсы'),
 N('sub',590,'Имитация отжига|Схема О'),N('process',690,'Проверить план|Рассчитать сценарные затраты'),
 N('data',790,'Вывести план, стоимость, журнал'),
 N('term',900,'Конец',h=42,w=170)
],[E([(380,106),(380,143)]),E([(380,197),(380,225)]),E([(380,315),(380,363)],'Да',400,335),
 E([(535,270),(560,270)],'Нет',550,250),E([(665,297),(665,900),(465,900)]),
 E([(380,417),(380,463)]),E([(380,517),(380,563)]),E([(380,617),(380,663)]),
 E([(380,717),(380,763)]),E([(380,817),(380,879)])],980)

diagram('algorithm-transport','Схема Т. Транспортный симплекс-метод',[
 N('term',70,'Начало',w=170,h=40),N('data',140,'Ввести запасы, спрос, тарифы'),
 N('decision',235,'Баланс и данные|допустимы?',h=90),
 N('data',235,'Вывести ошибку',x=670,w=200),
 N('prep',340,'Построить начальный план|Дополнить базис до дерева'),
 N('process',435,'Вычислить потенциалы|и оценки клеток'),
 N('decision',540,'Есть отрицательная|оценка?',h=90),
 N('data',540,'Вывести план|и журнал',x=670,w=200),
 N('process',655,'Выбрать входящую клетку|Построить цикл'),
 N('process',755,'Найти перенос и выходящую клетку|Обновить план, базис, журнал',w=360),
 N('decision',865,'Лимит итераций|исчерпан?',h=90),
 N('data',865,'Вывести ошибку|лимита',x=670,w=200),
 N('term',1010,'Конец',w=170,h=40)
],[E([(380,90),(380,113)]),E([(380,167),(380,190)]),
 E([(535,235),(570,235)],'Нет',550,215),E([(670,262),(780,262),(780,1010),(465,1010)]),
 E([(380,280),(380,313)],'Да',400,297),E([(380,367),(380,408)]),E([(380,462),(380,495)]),
 E([(535,540),(570,540)],'Нет',552,520),E([(670,567),(780,567)]),
 E([(380,585),(380,628)],'Да',400,605),E([(380,682),(380,728)]),E([(380,782),(380,820)]),
 E([(535,865),(570,865)],'Да',552,845),E([(670,892),(780,892)]),
 E([(225,865),(120,865),(120,435),(225,435)],'Нет',170,845)],1080)

diagram('algorithm-anneal','Схема О. Имитация отжига',[
 N('term',65,'Начало',w=160,h=36),N('data',125,'Ввести данные, поставки|и параметры'),
 N('decision',205,'Вход и начальный|план допустимы?',h=80),
 N('data',205,'Вывести ошибку',x=670,w=200),
 N('prep',300,'Задать генератор, t = 0|Текущий и лучший планы'),
 N('decision',395,'t меньше L?',h=70),
 N('data',395,'Вывести лучший|план и журнал',x=670,w=200),
 N('process',480,'Рассчитать температуру|Предложить соседний план'),
 N('decision',570,'Сосед допустим?',h=70),
 N('process',660,'Рассчитать стоимость,|её изменение и число u'),
 N('decision',750,'Принять переход?',h=70),
 N('process',845,'Обновить текущий|и при улучшении лучший план'),
 N('process',940,'Записать шаг, увеличить t'),
 N('term',1035,'Конец',x=670,w=170,h=40)
],[E([(380,83),(380,98)]),E([(380,152),(380,165)]),
 E([(535,205),(570,205)],'Нет',550,185),E([(670,232),(780,232),(780,1035),(755,1035)]),
 E([(380,245),(380,273)],'Да',400,260),E([(380,327),(380,360)]),
 E([(535,395),(570,395)],'Нет',550,375),E([(670,422),(670,1015)]),
 E([(380,430),(380,453)],'Да',400,441),E([(380,507),(380,535)]),
 E([(225,570),(150,570),(150,940),(225,940)],'Нет',180,550),
 E([(380,605),(380,633)],'Да',400,617),E([(380,687),(380,715)]),
 E([(225,750),(150,750)],'Нет',180,730),
 E([(380,785),(380,818)],'Да',400,800),E([(380,872),(380,913)]),
 E([(380,967),(380,995),(80,995),(80,395),(225,395)])],1090)
print('Three SVG and single-page PDF diagrams created')

