from pathlib import Path
import json
import statistics as st
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

root = Path(__file__).resolve().parents[1]
r = json.loads((root / 'docs/results/experiments.json').read_text())
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 10, 'axes.spines.top': False, 'axes.spines.right': False})
fig, ax = plt.subplots(figsize=(8, 3.5), layout='constrained')
ax.plot([v['step'] for v in r['trace']], [v['current'] for v in r['trace']], color='#8aa5b3', linewidth=1, label='Текущий план')
ax.plot([v['step'] for v in r['trace']], [v['best'] for v in r['trace']], color='#a23f18', linewidth=2, label='Лучший план')
ax.set(xlabel='Предложение соседа', ylabel='Ожидаемая стоимость, у. е.', title='12 адресов, seed 0, температура от 20 до 0.1')
ax.legend(frameon=False)
ax.grid(axis='y', alpha=.2)
fig.savefig(root / 'docs/results/convergence.png', dpi=180)
fig.savefig(root / 'docs/results/convergence.pdf')
plt.close(fig)
fmt = lambda x: ('%.2f' % x).rstrip('0').rstrip('.')
names = {'small':'4 адреса','readiness':'Готовность депо','shift':'6 адресов','fleet':'12 адресов'}
methods = {'nearest':'Ближайший адрес','random':'Случайный порядок','greedy':'Только улучшения','anneal':'Отжиг'}
lines = ['| Пример | Метод | Минимум | Медиана | Максимум | Ст. отклонение | Среднее оценок | Среднее время, мс |','| --- | --- | --- | --- | --- | --- | --- | --- |']
for case in names:
    for method in methods:
        a = [x for x in r['runs'] if x['case']==case and x['method']==method]
        values = [x['value'] for x in a]
        lines.append('| '+' | '.join([names[case],methods[method],fmt(min(values)),fmt(st.median(values)),fmt(max(values)),fmt(st.pstdev(values)),fmt(st.mean(x['evaluations'] for x in a)),fmt(st.mean(x['ms'] for x in a))])+' |')
params=['| Предложений | T0 | Минимум | Медиана | Максимум |','| --- | --- | --- | --- | --- |']
for steps in [100,1000,3000]:
    for t in [2,20,100]:
        v=[x['value'] for x in r['parameters'] if x['steps']==steps and x['temperature']==t]
        params.append('| '+' | '.join(map(str,[steps,t,fmt(min(v)),fmt(st.median(v)),fmt(max(v))]))+' |')
criteria=['| Пример | Критерий поиска | Ожидание найденного плана | Максимум сценариев |','| --- | --- | --- | --- |']
for v in r['criteria']:
    criteria.append('| '+' | '.join([names[v['case']], 'Ожидание' if v['criterion']=='total' else 'Максимум',fmt(v['score']['total']),fmt(v['score']['max'])])+' |')
text=(root/'scripts/example-template.md').read_text()
for key,value in {'RUN_TABLE':'\n'.join(lines),'PARAM_TABLE':'\n'.join(params),'CRITERIA_TABLE':'\n'.join(criteria),'NODE_VERSION':r['node'],'PLATFORM':r['platform'],'ARCH':r['architecture']}.items():
    text=text.replace(key,value)
(root/'docs/05_example.md').write_text(text)
print('Experiment report and plots created')

