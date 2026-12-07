from pathlib import Path
import html
import importlib.util
import math
import re
import xml.etree.ElementTree as ET
from tempfile import TemporaryDirectory
from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, Flowable, Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/design'
D = OUT / 'diagrams'
D.mkdir(exist_ok=True)
with TemporaryDirectory() as tmp:
    for name, weight in [('Golos', 400), ('GolosBold', 600)]:
        font = instantiateVariableFont(Font(str(ROOT / 'site/assets/golos.ttf')), {'wght': weight}, inplace=True)
        path = Path(tmp) / (name + '.ttf')
        font.save(str(path))
        pdfmetrics.registerFont(TTFont(name, str(path)))

FONT_CHARS = Font(str(ROOT / 'site/assets/golos.ttf')).getBestCmap()
FALLBACK = Path(importlib.util.find_spec('matplotlib').origin).parent / 'mpl-data/fonts/ttf/DejaVuSans.ttf'
pdfmetrics.registerFont(TTFont('MathSupport', str(FALLBACK)))

INK = '#17354a'
FILL = '#eaf2f7'
ACCENT = '#236e87'
diagrams = {}

def diagram(key, title, h=480):
    g = {'key': key, 'title': title, 'w': 1000, 'h': h, 'boxes': [], 'lines': [], 'texts': []}
    diagrams[key] = g
    return g

def box(g, x, y, w, h, text, dashed=False, fill=FILL, underline=False):
    g['boxes'].append(dict(x=x,y=y,w=w,h=h,text=text,dashed=dashed,fill=fill,underline=underline))

def label(g, x, y, text, size=16, anchor='middle'):
    g['texts'].append(dict(x=x,y=y,text=text,size=size,anchor=anchor))

def line(g, pts, text='', tx=None, ty=None, arrow=True, dashed=False, hollow=False):
    g['lines'].append(dict(pts=pts,arrow=arrow,dashed=dashed,hollow=hollow))
    if text:
        a,b=pts[0],pts[-1]
        label(g, tx if tx is not None else (a[0]+b[0])/2, ty if ty is not None else (a[1]+b[1])/2-12, text,14)

def idef(key, title, future=False, context=False):
    g=diagram(key,title,360 if context else 650)
    if context:
        box(g,330,130,340,100,'Провести учебную сессию\nпо оптимизации снабжения\nA0')
        line(g,[(20,180),(330,180)],'I1: учебный сценарий',160,160)
        line(g,[(670,180),(980,180)],'O1: план и разбор',825,160)
        line(g,[(500,55),(500,130)],'C1: модель и критерии оценки',500,35)
        line(g,[(500,315),(500,230)],'M1: студент, преподаватель; '+('ИС, браузер' if future else 'бумага, таблицы'),500,340)
        return g
    names=['Подготовить\nусловия','Составить\nплан','Проверить\nрезультат','Разобрать\nрешение']
    for k,name in enumerate(names):
        x=65+225*k;y=110+90*k
        box(g,x,y,185,75,f'{name}\nA{k+1}')
        line(g,[(x+92,65),(x+92,y)],f'C1.{k+1}',x+92,55)
        line(g,[(x+92,550),(x+92,y+75)],f'M1.{k+1}',x+92,572)
        if k<3:
            line(g,[(x+185,y+37),(x+205,y+37),(x+205,y+127),(x+225,y+127)])
            label(g,x+220,y+69,['условия','план','результат'][k],13)
    line(g,[(15,147),(65,147)])
    label(g,15,125,'I1',14)
    line(g,[(925,417),(985,417)])
    label(g,962,397,'O1',14)
    label(g,500,35,'A0: декомпозиция A-0. Общие границы I1 / O1 / C1 / M1 сохраняются.',16)
    label(g,500,585,'C1.1: задание; C1.2: ограничения; C1.3: критерии; C1.4: рубрика',15)
    label(g,500,614,'M1: '+('преподаватель; студент + ИС; ИС; студент + преподаватель' if future else 'преподаватель; студент + таблицы; студент + таблицы; преподаватель'),14)
    return g

g=diagram('00-optimization-flow','Рисунок 1. Схема решения верхнего уровня',140)
for i,t in enumerate(['O1 Проверить\nвходные данные','O2 Распределить\nпоставки','O3 Найти\nмаршруты','O4 Оценить\nрезультат']):
    box(g,15+i*250,30,220,75,t)
    if i<3:line(g,[(235+i*250,67),(265+i*250,67)])
label(g,500,130,'Состав поставок передаётся в маршрутный поиск. Ошибка входа завершает расчёт.',15)

idef('01-asis-context','Рисунок 2. AS-IS: контекст A-0',context=True)
idef('02-asis-decomposition','Рисунок 3. AS-IS: декомпозиция A0')
idef('03-tobe-context','Рисунок 4. TO-BE: контекст A-0',True,True)
idef('04-tobe-decomposition','Рисунок 5. TO-BE: декомпозиция A0',True)
g=diagram('05-c4-context','Рисунок 6. C4: контекст системы',500)
box(g,360,195,280,110,'Последний рубеж\nОбучающая ИС\nПланирование и симуляция')
box(g,20,45,230,75,'Студент\nПланирует и учится')
box(g,750,45,230,75,'Преподаватель\nПроверяет решения')
box(g,20,375,230,75,'Сопровождающий\nПубликует версии')
box(g,750,375,230,75,'GitHub / Pages\nВнешний хостинг')
line(g,[(250,85),(305,85),(305,225),(360,225)],'играет / браузер',170,150)
line(g,[(750,85),(695,85),(695,225),(640,225)],'проверяет / браузер',830,150)
line(g,[(250,415),(305,415),(305,275),(360,275)],'меняет файлы / Git',175,350)
line(g,[(750,415),(695,415),(695,275),(640,275)],'выдаёт сборку / HTTPS',840,350)
g=diagram('06-c4-containers','Рисунок 7. C4: контейнеры',510)
box(g,25,30,950,450,'',True,fill='#ffffff')
label(g,500,57,'Граница поставляемой системы: статический клиент и автономный решатель',17)
box(g,50,100,250,90,'Браузерная игра\nHTML / CSS / JavaScript\nsite/game/td/')
box(g,375,100,250,90,'localStorage\nJSON состояния\nlast-line-td16')
box(g,700,100,250,90,'Статическая сборка\nGitHub Pages\nHTML / JS / изображения')
box(g,50,345,250,80,'CLI-решатель\nNode.js\napp/solve.mjs')
box(g,375,345,250,80,'Файлы сценариев\nJSON\napp/data/')
box(g,700,345,250,80,'Результаты расчёта\nJSON\nпуть пользователя')
line(g,[(300,145),(375,145)],'JSON read/write',335,225)
line(g,[(700,165),(675,165),(675,275),(175,275),(175,190)],'получает ресурсы / HTTPS',490,300)
line(g,[(375,390),(300,390)],'читает / fs',337,335)
line(g,[(175,425),(175,463),(825,463),(825,425)],'записывает / fs JSON',500,448)
label(g,500,320,'Игровой клиент не вызывает CLI и не имеет сервера расчётов.',14)
g=diagram('07-c4-components','Рисунок 8. C4: компоненты браузерной игры',520)
box(g,35,60,270,100,'UIController\napp.js\nКарта, выбор, подсказки')
box(g,365,60,270,100,'GameSession\nengine.js\nЭкономика, волны, фазы')
box(g,695,60,270,100,'SaveAdapter\napp.js\nsave / load, checkpoint')
box(g,35,350,270,100,'SupplyPlanner\nengine.js\nsupplyInfo / pivot')
box(g,365,350,270,100,'RoutePlanner\nengine.js + anneal.js\nsetRoute / search / accept')
box(g,695,350,270,100,'BattleSimulator\nengine.js\nlaunch / tick / step')
line(g,[(305,110),(365,110)],'команды / JS',335,40)
line(g,[(635,110),(695,110)],'снимок / JS',665,185)
line(g,[(420,160),(420,240),(170,240),(170,350)],'план поставок / JS',245,222)
line(g,[(500,160),(500,350)],'перестановки / JS',590,325)
line(g,[(600,160),(600,280),(830,280),(830,350)],'план боя / JS',785,257)
label(g,500,490,'Логические компоненты: GameSession и три планировщика пока разделяют engine.js.',15)
g=diagram('08-uml-classes','Рисунок 9. UML: модель классов предметной области',600)
box(g,350,30,300,120,'GameState\nphase: Phase; wave: int\nhp: number; coins: number\ntowers: Tower[0..12]')
box(g,20,240,280,120,'SupplyPlan\nx: int[2][N]; basis: int[]\ncost: number[2][N]\nstock: int[2]')
box(g,360,240,280,120,'Tower\nid: int; pad: 0..11\ntype: gun | mortar | frost\nlevel: 1..3; ammo: number')
box(g,700,240,280,120,'RoutePlan\nroutes: TowerId[2][]\nbest: Snapshot?\nsearch: int; temperature: number')
box(g,350,460,300,105,'WaveResult\nphase: result | won | lost\nwaveKills: int; waveLeaks: int\nhp: number')
line(g,[(410,150),(410,185),(160,185),(160,240)],arrow=False)
line(g,[(500,150),(500,240)],arrow=False)
line(g,[(590,150),(590,205),(840,205),(840,240)],arrow=False)
line(g,[(650,90),(990,90),(990,512),(650,512)],arrow=False)
label(g,680,80,'1',14)
label(g,680,500,'0..1',14)
label(g,390,170,'1',14)
label(g,180,230,'1',14)
label(g,520,170,'1',14)
label(g,530,230,'0..12',14)
label(g,610,170,'1',14)
label(g,860,230,'1',14)
for b in g['boxes']:
    line(g,[(b['x'],b['y']+31),(b['x']+b['w'],b['y']+31)],arrow=False)
g=diagram('09-uml-objects','Рисунок 10. UML: снимок объектов плана',420)
box(g,25,35,300,130,'s: GameState\nphase=plan; wave=0\nhp=20; coins=68\nversion=16',underline=True)
box(g,370,35,260,130,'t1: Tower\nid=1; pad=0\ntype=gun; level=1\nammo=3',underline=True)
box(g,695,35,280,130,'t2: Tower\nid=2; pad=1\ntype=mortar; level=1\nammo=3',underline=True)
box(g,25,265,430,115,'supply: SupplyPlan\nstock=[4,3]; x=[[0,4],[3,0]]\nbasis=[1,2,0]; cost=[[4,5],[8,6]]',underline=True)
box(g,565,265,410,115,'route: RoutePlan\nroutes=[[2],[1]]\nsearch=24; temperature=10',underline=True)
line(g,[(325,85),(370,85)],arrow=False)
line(g,[(325,130),(345,130),(345,205),(830,205),(830,165)],arrow=False)
line(g,[(175,165),(175,265)],arrow=False)
line(g,[(325,130),(345,130),(345,230),(770,230),(770,265)],arrow=False)
g=diagram('10-uml-sequence','Рисунок 11. UML: расчёт и выдача результата',660)
xs=[100,300,500,700,900]
for x,name in zip(xs,['Аналитик','CLI','Model','Transport','Anneal']):
    box(g,x-80,25,160,55,name)
    line(g,[(x,80),(x,635)],arrow=False,dashed=True)
box(g,255,265,710,320,'',False,fill='#ffffff')
line(g,[(320,265),(320,292),(255,292)],arrow=False)
label(g,287,283,'opt',14)
label(g,475,283,'[данные корректны]',14)
messages=[(0,1,115,'1. input.json, output.json'),(1,2,160,'2. validateScene(scene)'),(2,1,205,'3. допустимо / ошибка'),(1,3,330,'4. transport(supply, demand, cost)'),(3,1,375,'5. x, стоимость, журнал'),(1,4,420,'6. anneal(scene, x, options)'),(4,1,465,'7. routes, best, история'),(1,2,510,'8. evaluate + проверки'),(2,1,555,'9. score, нарушения'),(1,0,620,'10. JSON результата / ошибка')]
for a,b,y,t in messages:
    line(g,[(xs[a],y),(xs[b],y)],t,(xs[a]+xs[b])/2,y-13,dashed=a>b)
label(g,680,242,'При ошибке: вернуть результат без вызова методов',14)
g=diagram('11-uml-state','Рисунок 12. UML: жизненный цикл игровой сессии',470)
box(g,45,180,210,90,'plan\nПодготовка')
box(g,395,180,210,90,'battle\nСимуляция')
box(g,745,40,210,90,'result\nВолна завершена')
box(g,745,200,210,70,'won\nКампания пройдена')
box(g,745,350,210,70,'lost\nHP = 0')
label(g,50,110,'●',24)
line(g,[(50,110),(150,110),(150,180)],'create()',235,145)
line(g,[(255,220),(395,220)],'launch() [есть башни]',330,172)
line(g,[(605,200),(675,200),(675,85),(745,85)],'волна 1-5',665,45)
line(g,[(605,235),(745,235)],'волна 6',675,218)
line(g,[(605,255),(675,255),(675,385),(745,385)],'HP ≤ 0',600,352)
line(g,[(850,40),(850,15),(150,15),(150,180)],'next() / новая волна',500,36)
label(g,340,350,'pause: флаг внутри battle; menu: состояние UI',16)
label(g,340,385,'retry / загрузка боя: возврат к checkpoint в plan',15)
label(g,340,425,'won / lost: до выбора повтора или новой игры',15)
g=diagram('13-game-loop','Рисунок 14. Игровой цикл и обучение',450)
for x,y,t in [(20,60,'Построить и улучшить\nбашни за монеты'),(365,60,'Распределить груз\nтранспортным циклом'),(710,60,'Проложить путь\nи выполнить отжиг'),(710,300,'Запустить волну\nдоставка и автоатака'),(365,300,'Увидеть последствия\nпатроны, прорывы, HP'),(20,300,'Изменить решение\nновые тарифы и враги')]:
    box(g,x,y,270,95,t)
line(g,[(290,108),(365,108)],'баланс',330,90)
line(g,[(635,108),(710,108)],'грузы',672,90)
line(g,[(845,155),(845,300)],'план',880,230)
line(g,[(710,348),(635,348)],'итог',672,330)
line(g,[(365,348),(290,348)],'разбор',330,330)
line(g,[(155,300),(155,155)])
label(g,60,220,'новая',14)
label(g,60,242,'волна',14)
label(g,500,235,'6 волн; победа при HP > 0 после последней',16)
g=diagram('14-teacher-wireframe','Рисунок 15. Макет преподавательского режима (проект)',480)
box(g,20,25,960,430,'',True,fill='#ffffff')
label(g,500,55,'ПРОЕКТ РАСШИРЕНИЯ. В версии 0.16 этого экрана нет.',19)
box(g,45,90,280,170,'Сценарий\nseed: 42\nсклады: 2\nволны: 6\nПодготовить задание')
box(g,365,90,575,170,'Сравнение одного сценария\nПлан игрока / алгоритм\nC_sup; F_route; HP; простои\nОдинаковые башни, seed и бюджет')
box(g,45,305,895,105,'Журнал действий и разбор\nЦикл: балансы, θ, Δ; отжиг: Δ, T, u, принятие\nЭкспорт обезличенного JSON / локальный разбор')

def paint(c,g):
    h=g['h']
    c.setLineWidth(1.3)
    for b in g['boxes']:
        c.setStrokeColor(colors.HexColor(INK));c.setFillColor(colors.HexColor(b['fill']))
        c.setDash(6,4) if b['dashed'] else c.setDash()
        c.rect(b['x'],h-b['y']-b['h'],b['w'],b['h'],fill=1)
    c.setDash()
    for e in g['lines']:
        c.setStrokeColor(colors.HexColor(ACCENT));c.setFillColor(colors.HexColor(ACCENT))
        c.setDash(5,4) if e['dashed'] else c.setDash()
        for a,b in zip(e['pts'],e['pts'][1:]):c.line(a[0],h-a[1],b[0],h-b[1])
        if e['arrow']:
            a,b=e['pts'][-2:];theta=math.atan2(b[1]-a[1],b[0]-a[0]);p=c.beginPath();p.moveTo(b[0],h-b[1])
            for d in [-.5,.5]:p.lineTo(b[0]-10*math.cos(theta+d),h-b[1]+10*math.sin(theta+d))
            p.close();c.drawPath(p,fill=0 if e['hollow'] else 1)
    c.setDash()
    for b in g['boxes']:
        rows=b['text'].split('\n');size=17
        for k,t in enumerate(rows):
            c.setFont('MathSupport' if any(ord(ch) not in FONT_CHARS for ch in t) else ('GolosBold' if k==0 else 'Golos'),size)
            c.setFillColor(colors.HexColor(INK))
            y=h-b['y']-22-k*23
            c.drawCentredString(b['x']+b['w']/2,y,t)
            if k==0 and b['underline']:
                w=pdfmetrics.stringWidth(t,'GolosBold',size);c.line(b['x']+(b['w']-w)/2,y-3,b['x']+(b['w']+w)/2,y-3)
    for t in g['texts']:
        name='MathSupport' if any(ord(ch) not in FONT_CHARS for ch in t['text']) else 'Golos'
        w=pdfmetrics.stringWidth(t['text'],name,t['size'])
        c.setFillColor(colors.white);c.rect(t['x']-w/2-3,h-t['y']-3,w+6,t['size']+5,stroke=0,fill=1)
        c.setFont(name,t['size']);c.setFillColor(colors.HexColor(INK))
        c.drawCentredString(t['x'],h-t['y'],t['text'])

for key,g in diagrams.items():
    xml=ET.Element('mxfile',host='app.diagrams.net');dg=ET.SubElement(xml,'diagram',name=g['title'],id=key)
    model=ET.SubElement(dg,'mxGraphModel',dx='1000',dy=str(g['h']),grid='1',page='1',pageWidth='1000',pageHeight=str(g['h']))
    r=ET.SubElement(model,'root');ET.SubElement(r,'mxCell',id='0');ET.SubElement(r,'mxCell',id='1',parent='0')
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="{g["h"]}" viewBox="0 0 1000 {g["h"]}">',f'<title>{html.escape(g["title"])}</title>','<rect width="100%" height="100%" fill="white"/>','<defs><marker id="a" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 Z" fill="#236e87"/></marker></defs>']
    k=2
    for b in g['boxes']:
        value=b['text']
        if b['underline']:
            rows=value.split('\n');value='<u>'+html.escape(rows[0])+'</u><br>'+ '<br>'.join(html.escape(v) for v in rows[1:])
        cell=ET.SubElement(r,'mxCell',id=str(k),value=value,style=f'whiteSpace=wrap;html={int(b["underline"])};fillColor={b["fill"]};strokeColor={INK};fontColor={INK};fontSize=17;dashed={int(b["dashed"])};',vertex='1',parent='1');k+=1
        ET.SubElement(cell,'mxGeometry',x=str(b['x']),y=str(b['y']),width=str(b['w']),height=str(b['h']),attrib={'as':'geometry'})
        dash=' stroke-dasharray="6 4"' if b['dashed'] else ''
        svg.append(f'<rect x="{b["x"]}" y="{b["y"]}" width="{b["w"]}" height="{b["h"]}" fill="{b["fill"]}" stroke="{INK}"{dash}/>')
    for e in g['lines']:
        cell=ET.SubElement(r,'mxCell',id=str(k),style=f'endArrow={"classic" if e["arrow"] else "none"};html=0;strokeColor={ACCENT};dashed={int(e["dashed"])};',edge='1',parent='1');k+=1
        geo=ET.SubElement(cell,'mxGeometry',relative='1',attrib={'as':'geometry'})
        for p,n in [(e['pts'][0],'sourcePoint'),(e['pts'][-1],'targetPoint')]:ET.SubElement(geo,'mxPoint',x=str(p[0]),y=str(p[1]),attrib={'as':n})
        if len(e['pts'])>2:
            ar=ET.SubElement(geo,'Array',attrib={'as':'points'})
            for p in e['pts'][1:-1]:ET.SubElement(ar,'mxPoint',x=str(p[0]),y=str(p[1]))
        marker=' marker-end="url(#a)"' if e['arrow'] else '';dash=' stroke-dasharray="5 4"' if e['dashed'] else ''
        svg.append(f'<polyline points="{" ".join(str(p[0])+","+str(p[1]) for p in e["pts"])}" fill="none" stroke="{ACCENT}" stroke-width="1.3"{marker}{dash}/>')
    for b in g['boxes']:
        for i,t in enumerate(b['text'].split('\n')):
            dec=' text-decoration="underline"' if i==0 and b['underline'] else ''
            svg.append(f'<text x="{b["x"]+b["w"]/2}" y="{b["y"]+22+i*23}" text-anchor="middle" font-family="Arial,sans-serif" font-size="17" fill="{INK}"{dec}>{html.escape(t)}</text>')
    for t in g['texts']:
        cell=ET.SubElement(r,'mxCell',id=str(k),value=t['text'],style=f'text;html=0;fillColor=#ffffff;fontSize={t["size"]};fontColor={INK};align=center;',vertex='1',parent='1');k+=1
        label_font='MathSupport' if any(ord(ch) not in FONT_CHARS for ch in t['text']) else 'Golos'
        label_width=pdfmetrics.stringWidth(t['text'],label_font,t['size'])+20
        ET.SubElement(cell,'mxGeometry',x=str(t['x']-label_width/2),y=str(t['y']-t['size']-3),width=str(label_width),height=str(t['size']+8),attrib={'as':'geometry'})
        name='MathSupport' if any(ord(ch) not in FONT_CHARS for ch in t['text']) else 'Golos'
        tw=pdfmetrics.stringWidth(t['text'],name,t['size'])
        svg.append(f'<rect x="{t["x"]-tw/2-3}" y="{t["y"]-t["size"]-2}" width="{tw+6}" height="{t["size"]+5}" fill="white"/>')
        svg.append(f'<text x="{t["x"]}" y="{t["y"]}" text-anchor="middle" font-family="Arial,sans-serif" font-size="{t["size"]}" fill="{INK}">{html.escape(t["text"])}</text>')
    svg.append('</svg>')
    (D/(key+'.svg')).write_text('\n'.join(svg))
    ET.ElementTree(xml).write(D/(key+'.drawio'),encoding='utf-8',xml_declaration=True)
    c=Canvas(str(D/(key+'.pdf')),pagesize=(1000,g['h']));paint(c,g);c.showPage();c.save()

base=ParagraphStyle('Body',fontName='Golos',fontSize=10.0,leading=13.7,textColor=colors.HexColor(INK),spaceAfter=8)
head=ParagraphStyle('Heading',parent=base,fontName='GolosBold',fontSize=17,leading=21,spaceAfter=13)
sub=ParagraphStyle('Subheading',parent=base,fontName='GolosBold',fontSize=11.7,leading=15.3,spaceBefore=7,spaceAfter=8)
small=ParagraphStyle('Small',parent=base,fontSize=8.1,leading=10.6,spaceAfter=5)

class Figure(Flowable):
    def __init__(self,g):
        super().__init__();self.g=g;self.width=495;self.height=g['h']*.495
    def wrap(self,*args):return self.width,self.height
    def draw(self):
        self.canv.saveState();self.canv.scale(.495,.495);paint(self.canv,self.g);self.canv.restoreState()

def fmt(s):
    s=html.escape(s)
    s=''.join('<font name="MathSupport">'+ch+'</font>' if ord(ch)>127 and ord(ch) not in FONT_CHARS else ch for ch in s)
    s=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',lambda m:'<link color="#236e87" href="'+html.escape(m[2] if m[2].startswith('https:') else 'https://github.com/ProgrammistNik/Delivery_Optimization_Game/blob/main/'+str((OUT/m[2]).resolve().relative_to(ROOT)))+'">'+m[1]+'</link>',s)
    return re.sub(r'`([^`]+)`',r'<b>\1</b>',s)

def footer(c,doc):
    c.saveState();c.setFont('Golos',8);c.setFillColor(colors.HexColor('#637a87'))
    c.drawString(44,27,'ПрИС • Последний рубеж • проект 1.1 • 07.12.2026')
    c.drawRightString(A4[0]-44,27,str(doc.page));c.restoreState()

story=[]
for pi,page in enumerate((OUT/'design-document.md').read_text().split('\n---\n')):
    if pi:story.append(PageBreak())
    rows=[]
    def flush():
        if not rows:return
        widths=[495/len(rows[0])]*len(rows[0]);t=Table(rows,colWidths=widths,repeatRows=1,hAlign='LEFT')
        t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),colors.HexColor(FILL)),('LINEBELOW',(0,0),(-1,-1),.3,colors.HexColor('#cddce4')),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),4),('BOTTOMPADDING',(0,0),(-1,-1),4)]));story.extend([t,Spacer(1,9)]);rows.clear()
    for l in page.splitlines():
        if not l.strip():continue
        if l.startswith('|'):
            cells=[v.strip() for v in l.strip('|').split('|')]
            if not all(re.fullmatch('[-: ]+',v) for v in cells):rows.append([Paragraph(fmt(v),small) for v in cells])
            continue
        flush()
        if l.startswith('!['):
            target=re.search(r'\]\((.*?)\)',l)[1];key=Path(target).stem
            if key in diagrams:story.extend([Figure(diagrams[key]),Spacer(1,9)])
            else:
                p=OUT/target;image=Image(str(p));image.drawHeight*=495/image.drawWidth;image.drawWidth=495;story.extend([image,Spacer(1,9)])
        elif l.startswith('# '):story.append(Paragraph(fmt(l[2:]),head))
        elif l.startswith('## '):story.append(Paragraph(fmt(l[3:]),head))
        elif l.startswith('### '):story.append(Paragraph(fmt(l[4:]),sub))
        else:story.append(Paragraph(fmt(l),small if l.startswith('Рисунок ') else base))
    flush()
SimpleDocTemplate(str(OUT/'design-document.pdf'),pagesize=A4,leftMargin=44,rightMargin=44,topMargin=38,bottomMargin=48,title='Последний рубеж: проектирование информационной системы',author='Соколов Никита Константинович').build(story,onFirstPage=footer,onLaterPages=footer)
print('Built',len(diagrams),'editable diagrams and design-document.pdf')
