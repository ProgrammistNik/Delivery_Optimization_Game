# Проектирование информационной системы

Актуальный комплект по ПрИС: версия 1.1 от 7 декабря 2026 года. Описывается игра Последний рубеж 0.16 и автономный решатель из этого же репозитория.

## Оглавление

1. [Основной документ](design-document.md).
2. [Документ в PDF](design-document.pdf).
3. [Покрытие требований методички](rubric-coverage.md).
4. [Проверки и измерения](evidence/verification.md).
5. [Контракт планируемого экспорта](data-contracts.md).
6. [Проект режима преподавателя](learning-extension.md).
7. [Математическая постановка](../02_formulation.md), [схема решения](../03_solution_scheme.md), [алгоритмы](../04_algorithm.md).

## Диаграммы

Каждая схема находится в трёх форматах с одинаковым именем: drawio для редактирования, SVG для просмотра в репозитории и PDF. Файлы drawio содержат блоки, подписи и стрелки, а не вставленный снимок. Файл можно открыть в diagrams.net и изменить отдельные элементы.

| Рисунок | Содержание | Исходник | Изображение |
| --- | --- | --- | --- |
| 1 | Схема решения | [drawio](diagrams/00-optimization-flow.drawio) | [SVG](diagrams/00-optimization-flow.svg) |
| 2 | ASIS, контекст | [drawio](diagrams/01-asis-context.drawio) | [SVG](diagrams/01-asis-context.svg) |
| 3 | ASIS, декомпозиция | [drawio](diagrams/02-asis-decomposition.drawio) | [SVG](diagrams/02-asis-decomposition.svg) |
| 4 | TOBE, контекст | [drawio](diagrams/03-tobe-context.drawio) | [SVG](diagrams/03-tobe-context.svg) |
| 5 | TOBE, декомпозиция | [drawio](diagrams/04-tobe-decomposition.drawio) | [SVG](diagrams/04-tobe-decomposition.svg) |
| 6 | C4, контекст | [drawio](diagrams/05-c4-context.drawio) | [SVG](diagrams/05-c4-context.svg) |
| 7 | C4, контейнеры | [drawio](diagrams/06-c4-containers.drawio) | [SVG](diagrams/06-c4-containers.svg) |
| 8 | C4, компоненты | [drawio](diagrams/07-c4-components.drawio) | [SVG](diagrams/07-c4-components.svg) |
| 9 | UML, классы | [drawio](diagrams/08-uml-classes.drawio) | [SVG](diagrams/08-uml-classes.svg) |
| 10 | UML, объекты | [drawio](diagrams/09-uml-objects.drawio) | [SVG](diagrams/09-uml-objects.svg) |
| 11 | UML, последовательность | [drawio](diagrams/10-uml-sequence.drawio) | [SVG](diagrams/10-uml-sequence.svg) |
| 12 | UML, состояния | [drawio](diagrams/11-uml-state.drawio) | [SVG](diagrams/11-uml-state.svg) |
| 13 | Фактический интерфейс | Скриншот, не схема | [JPEG](../../site/assets/screens/td-v16-combat.jpg) |
| 14 | Игровой цикл | [drawio](diagrams/13-game-loop.drawio) | [SVG](diagrams/13-game-loop.svg) |
| 15 | Проект интерфейса преподавателя | [drawio](diagrams/14-teacher-wireframe.drawio) | [SVG](diagrams/14-teacher-wireframe.svg) |

## Сборка

Из корня репозитория:

```sh
python3 -m pip install -r scripts/requirements.txt
python3 scripts/build-design.py
node --test tests/td.test.js app/tests/optimizer.test.js
```

Скрипт собирает PDF из design-document.md и создаёт изображения вместе с редактируемыми диаграммами. Основной шрифт берётся из ресурсов проекта. Дополнительный шрифт для математических символов берётся из установленного matplotlib. Интернет для самой сборки не нужен.

Геометрия схем задана в scripts/build-design.py. Изменения, сделанные вручную в drawio, нужно перенести в генератор перед повторной сборкой, иначе они будут перезаписаны. Папка содержит и самостоятельные редактируемые источники, и воспроизводимый способ получения комплекта.

## История

Версия 1.0: добавлены все 12 разделов методички, четыре IDEF0, три C4, четыре UML, схема решения, игровой цикл и макет расширения. Основной PDF занимает 25 страниц. Фактическая модель данных проверена по коду. Будущие функции не обозначены как реализованные.

Версия 1.1: сокращены организационные пояснения в основном документе и приложениях.
