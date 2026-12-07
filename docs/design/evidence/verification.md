# Реестр проверок ПрИС

Дата: 7 декабря 2026 года. Кодовая база: bed186d, игра 0.16. Изменения данного комплекта касаются документации и её сборки.

## Автоматические проверки

Команда из корня: `node --test tests/td.test.js app/tests/optimizer.test.js`.

Фактический результат повторного запуска: 20 проверок, 20 успешных, 0 ошибок. Это 10 проверок текущего игрового ядра и 10 проверок автономного решателя. Старые игровые прототипы в этот запуск не включались.

| Код | Файл | Точное имя проверки |
| --- | --- | --- |
| T01 | tests/td.test.js | dynamic transportation basis matches independent solver across tower layouts and waves |
| T02 | tests/td.test.js | construction and upgrades enforce economy and phase and change route demand |
| T03 | tests/td.test.js | supply changes physical loading, route membership and deliveries |
| T04 | tests/td.test.js | annealing uses true acceptance, cooling, budget and separately retained best |
| T05 | tests/td.test.js | a real timed delivery route has a strict swap minimum that hot annealing escapes |
| T06 | tests/td.test.js | combat uses finite ammo, automatic fire, actual enemy movement and pause |
| T07 | tests/td.test.js | good supply wins campaign while identical unoptimized build policy loses |
| T08 | tests/td.test.js | combat timestep, restart checkpoint and terminal states are stable |
| T09 | tests/td.test.js | neutral and worse transport pivots are legal and preserve physical balances |
| T10 | tests/td.test.js | player can apply unchanged and worse hand-built routes, but not incomplete or duplicate stops |
| T11 | app/tests/optimizer.test.js | accepted numerical example and 28 combinations |
| T12 | app/tests/optimizer.test.js | invalid inputs and infeasible indivisible orders rejected |
| T13 | app/tests/optimizer.test.js | seeded search reproducible and best never deteriorates |
| T14 | Измерение solveScene | 30 вызовов на app/data/small.json, результат в solver-performance.json |

Остальные семь проверок решателя также прошли. Проверяются независимый перебор транспортной задачи, вырожденный базис, учебный перенос, влияние времени готовности, принятие отжига, ожидание клиента и альтернативный критерий.

## Измерение производительности

В [solver-performance.json](solver-performance.json) сохранены среда и результат. Вызов solveScene выполнялся после одного прогрева, 30 раз на одном исходном JSON с seed 42. Засекался весь синхронный вызов, включая проверку данных. Чтение файла, запись результата и exact находятся вне замера.

Медиана: 7.87 мс. p95: 10.42 мс. Максимум: 12.61 мс. Машина: Apple M5 Pro, darwin arm64, Node v26.4.0. Получено total=161, max=191, пустые списки нарушений. Результат ограничен этой моделью, размером данных и средой.

## Прохождение игры

[Журнал 0.16](../../results/td-v16.md) содержит ранее проведённое браузерное прохождение: шесть волн, победа с 15 HP, отдельное поражение и повтор. Проверялись худший и прежний маршрут, нулевой и удорожающий цикл, сохранение, узкий экран. При подготовке документов браузерная сессия заново не проводилась, игровой код не менялся.

## Проверка модели данных

Снимок рисунка 10 получен из create(), build(s,0,'gun'), build(s,1,'mortar'). Проверены coins=68, stock=[4,3], x=[[0,4],[3,0]], basis=[1,2,0], cost=[[4,5],[8,6]], routes=[[2],[1]].

## Не выполнено

Приёмочные сценарии AT11, AT12, AT13, AT14 относятся к проектируемым функциям. Их нельзя считать пройденными. Независимое наблюдение новичка, полноценная проверка доступности и физический телефон не проверены. Оценка преподавателя не подменяется данным реестром.
