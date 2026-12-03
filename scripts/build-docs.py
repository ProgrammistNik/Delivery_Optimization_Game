from pathlib import Path
import re
import html

root = Path(__file__).resolve().parents[1]
source = (root / 'docs/gdd-v1.md').read_text()

def inline(text):
    text = html.escape(text)
    return re.sub(r'\[([^\]]+)\]\(([^)]+)\)', r'<a href="\2">\1</a>', text)

def render(text):
    result = []
    table = []
    for line in text.splitlines():
        if line.startswith('|'):
            cells = [x.strip() for x in line.strip('|').split('|')]
            if all(re.fullmatch(r'[-: ]+', x) for x in cells):
                continue
            tag = 'th' if not table else 'td'
            table.append('<tr>' + ''.join(f'<{tag}>{inline(x)}</{tag}>' for x in cells) + '</tr>')
            continue
        if table:
            result.append('<table>' + ''.join(table) + '</table>')
            table = []
        if not line:
            continue
        if line.startswith('### '):
            result.append('<h3>' + inline(line[4:]) + '</h3>')
        elif line.startswith('!['):
            result.append('<figure><img src="assets/delivery-mockup.svg" alt="Макет экрана поставок с двумя складами, двумя депо и таблицей объёмов"></figure>')
        else:
            result.append('<p>' + inline(line) + '</p>')
    return '\n'.join(result)

parts = re.split(r'^## ', source, flags=re.M)
sections = []
toc = []
for i, part in enumerate(parts[1:]):
    title, body = part.split('\n', 1)
    sections.append(f'<section id="section-{i}"><h2>{inline(title)}</h2>{render(body)}</section>')
    toc.append(f'<a href="#section-{i}">{inline(title)}</a>')

header = '''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Точная доставка. Мини-ГДД обучающей игры с симплекс-методом и имитацией отжига. Соколов Никита Константинович."><title>Точная доставка · Мини-ГДД</title><link rel="icon" href="assets/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="style.css"></head><body><a class="skip" href="#main">К содержанию</a><header class="site-header"><a class="brand" href="./">Точная доставка</a><nav aria-label="Навигация"><a href="mini/">Мини-игра</a><a href="checks.html">Проверка</a><a href="https://github.com/ProgrammistNik/Delivery_Optimization_Game">Исходники</a></nav></header>'''
content = '''<main class="document" id="main"><p class="eyebrow">Шаг 1 · Мини-ГДД 1.0</p><h1>Точная доставка</h1><p class="intro">Учебная игра про поставки и маршруты.<br>Решение игрока становится шагом метода оптимизации.</p><p class="meta">Соколов Никита Константинович<br>К3339, поток 1.2 · Индивидуальный проект · 1 декабря 2026</p><div class="actions"><a class="button primary" href="gdd-v1.pdf">Скачать мини-ГДД в PDF</a><a class="button" href="mini/">Открыть мини-игру Отскок</a></div><img class="figure-wide" src="assets/delivery-mockup.svg" alt="Макет Точной доставки: карта поставок и учебный перенос по циклу"><p class="caption">Макет будущей игры. Основная игра находится на этапе проектирования.</p><div class="notice">На первом шаге представлены описание и макет Точной доставки, а также отдельная готовая мини-игра Отскок. Это арканоид для проверки браузерной публикации, не прототип основной игры.</div><div class="doc-layout"><nav class="toc" aria-label="Разделы документа">'''
footer = '''</article></div></main><footer class="site-footer"><span>Точная доставка · Версия 1.0</span><span>Соколов Никита Константинович · 2026</span></footer></body></html>'''
content = content.replace('<div class="actions">', '<div class="notice">Дуэль дронов 0.6: игрок строит транспортный цикл и улучшает маршруты шагами отжига. Дроны атакуют автоматически, качество плана определяет победителя волны. <a href="prototype.html">Описание и PDF</a></div><div class="actions"><a class="button primary" href="game/">Играть в Точную доставку</a>', 1)
content = content.replace('Основная игра находится на этапе проектирования.', 'Ниже сохранён макет из мини-ГДД 1.0. Рабочая версия доступна по ссылке выше.')
(root / 'site/index.html').write_text(header + content + ''.join(toc) + '</nav><article class="prose">' + ''.join(sections) + footer)
