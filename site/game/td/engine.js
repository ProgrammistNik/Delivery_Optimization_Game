import {accept} from '../solver/anneal.js';
import {rng} from '../solver/model.js';

export const clone=v=>structuredClone(v);
export const ROAD=[[0,120],[250,120],[250,380],[540,380],[540,140],[800,140],[800,520],[1000,520]];
export const PADS=[[150,200],[330,180],[165,330],[350,300],[450,460],[620,300],[630,70],[725,220],[880,300],[720,440],[900,445],[445,65]];
export const SOURCES=[[55,550],[940,65]];
export const TYPES={
  gun:{name:'Пушка',cost:42,damage:6.5,rate:.7,range:145,color:'#eec572',demand:3,about:'Быстро стреляет в одну цель. Слаба против брони.'},
  mortar:{name:'Миномёт',cost:70,damage:15,rate:2.2,range:175,color:'#ed9274',demand:4,about:'Взрыв по группе. Пробивает броню, но стреляет медленно.'},
  frost:{name:'Криобашня',cost:55,damage:2.2,rate:1.15,range:145,color:'#8bdde7',demand:2,about:'Замедляет врага на 45%. Помогает другим башням.'}
};
export const WAVES=[
  {name:'Разведчики',brief:'Небольшой отряд. Пушка у первого поворота успеет встретить его несколько раз.',count:9,gap:2.1,hp:24,speed:45,bonus:55,weather:'Западные дороги открыты'},
  {name:'Быстрый рой',brief:'Быстрые враги идут плотнее. Замедление и взрывы помогают удержать группу.',count:17,gap:.8,hp:30,speed:60,bonus:60,weather:'Помехи на северных участках'},
  {name:'Бронеколонна',brief:'Бронированные машины гасят обычные попадания. Подготовь миномёты.',count:14,gap:1.5,hp:75,speed:39,bonus:70,weather:'Западный склад перегружен'},
  {name:'Два эшелона',brief:'Разведчики прикрывают тяжёлые машины. Нужна оборона на нескольких поворотах.',count:24,gap:1.05,hp:69,speed:54,bonus:75,weather:'Южный коридор замедлен'},
  {name:'Перегрузка',brief:'Длинная волна расходует боезапас. Проверь частоту доставки и очередность башен.',count:32,gap:.8,hp:98,speed:49,bonus:85,weather:'Тарифы восточного склада выросли'},
  {name:'Последний натиск',brief:'В конце идёт командная машина. Сохрани оборону и не оставь миномёты без боеприпасов.',count:29,gap:.9,hp:115,speed:51,bonus:0,weather:'Помехи меняют выгодные маршруты'}
];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const ROAD_LENGTH=ROAD.slice(1).reduce((n,p,i)=>n+dist(ROAD[i],p),0);
export function roadPoint(distance){for(let i=1;i<ROAD.length;i++){const d=dist(ROAD[i-1],ROAD[i]);if(distance<=d)return ROAD[i-1].map((v,k)=>v+(ROAD[i][k]-v)*distance/d);distance-=d;}return ROAD.at(-1);}
export const demand=t=>TYPES[t.type].demand+t.level-1;
export const stats=t=>({...TYPES[t.type],damage:TYPES[t.type].damage*(1+.48*(t.level-1)),rate:TYPES[t.type].rate/(1+.18*(t.level-1)),range:TYPES[t.type].range+12*(t.level-1)});
export function create(training=false){return {version:16,phase:'plan',wave:0,hp:20,coins:180,towers:[],x:[[],[]],basis:[],cost:[[],[]],stock:[0,0],routes:[[],[]],best:null,search:24,temperature:10,cooling:.85,attempts:0,last:null,transportLast:null,time:0,enemies:[],queue:[],trucks:[],shots:[],events:[],kills:0,leaks:0,waveKills:0,waveLeaks:0,paused:false,speed:1,training,lesson:0,nextId:1};}
export function tariffs(s){return [0,1].map(i=>s.towers.map(t=>{const p=PADS[t.pad];return Math.max(1,Math.round(dist(SOURCES[i],p)/100)+(s.wave>0&&(s.wave+i+t.pad)%4===0?5:0)+(s.wave===2&&i===0?3:0)+(s.wave===4&&i===1?4:0));}));}
function treeBasis(x){const n=x[0].length,parent=Array.from({length:n+2},(_,i)=>i),basis=[];const root=i=>{while(parent[i]!==i)i=parent[i];return i;};const add=(i,j)=>{const a=root(i),b=root(j+2);if(a!==b){parent[a]=b;basis.push(i*n+j);}};x.forEach((row,i)=>row.forEach((q,j)=>{if(q)add(i,j);}));x.forEach((row,i)=>row.forEach((_,j)=>add(i,j)));return basis;}
export function replan(s,reset=true){
  const n=s.towers.length,total=s.towers.reduce((v,t)=>v+demand(t),0);s.cost=tariffs(s);
  if(reset){
    s.stock=[Math.ceil(total*.53),Math.floor(total*.47)];s.stock[1]=total-s.stock[0];s.x=[Array(n).fill(0),Array(n).fill(0)];
    const remaining=[...s.stock],order=s.towers.map((_,j)=>j).sort((a,b)=>PADS[s.towers[b].pad][0]-PADS[s.towers[a].pad][0]);
    for(const j of order){let d=demand(s.towers[j]);for(let i=0;i<2;i++){const q=Math.min(d,remaining[i]);s.x[i][j]=q;remaining[i]-=q;d-=q;}}
    s.basis=treeBasis(s.x);
  }
  s.routes=[0,1].map(i=>{const ids=s.towers.filter((_,j)=>s.x[i][j]>0).map(t=>t.id),old=s.routes[i].filter(id=>ids.includes(id));return [...old,...ids.filter(id=>!old.includes(id))];});
  s.best=null;s.last=null;s.transportLast=null;
}
export function build(s,pad,type){
  if(s.phase!=='plan'||!Number.isInteger(pad)||!PADS[pad]||!TYPES[type]||s.towers.some(t=>t.pad===pad)||s.coins<TYPES[type].cost)return false;
  s.coins-=TYPES[type].cost;s.towers.push({id:s.nextId++,pad,type,level:1,ammo:3,cooldown:0,priority:'first',fired:0,empty:0});replan(s);return true;
}
export function upgrade(s,id){const t=s.towers.find(t=>t.id===id);if(s.phase!=='plan'||!t||t.level>=3||s.coins<upgradeCost(t))return false;s.coins-=upgradeCost(t);t.level++;replan(s);return true;}
export const upgradeCost=t=>Math.round(TYPES[t.type].cost*.7*t.level);
export function sell(s,id){const t=s.towers.find(t=>t.id===id);if(s.phase!=='plan'||!t)return false;s.coins+=Math.floor((TYPES[t.type].cost+(t.level>1?TYPES[t.type].cost*.7:0)+(t.level>2?TYPES[t.type].cost*1.4:0))*.65);s.towers=s.towers.filter(v=>v.id!==id);replan(s);return true;}
export function repair(s){if(s.phase!=='plan'||s.coins<30||s.hp>=20)return false;s.coins-=30;s.hp=Math.min(20,s.hp+4);return true;}
export function supplyCost(s){return s.x.reduce((n,row,i)=>n+row.reduce((v,q,j)=>v+q*s.cost[i][j],0),0);}
export function supplyInfo(s,i,j){
  const n=s.towers.length,enter=i*n+j;if(![0,1].includes(i)||!Number.isInteger(j)||j<0||j>=n||s.basis.includes(enter))return null;
  const adj=Array.from({length:n+2},()=>[]);for(const cell of s.basis){const a=Math.floor(cell/n),b=cell%n+2;adj[a].push([b,cell]);adj[b].push([a,cell]);}
  const prev=new Map(),queue=[i],seen=new Set(queue);for(let k=0;k<queue.length;k++)for(const [v,e] of adj[queue[k]])if(!seen.has(v)){seen.add(v);prev.set(v,[queue[k],e]);queue.push(v);}
  let v=j+2;const path=[];while(v!==i){const p=prev.get(v);if(!p)return null;path.push(p[1]);v=p[0];}path.reverse();
  const cycle=[{cell:enter,sign:1},...path.map((cell,k)=>({cell,sign:k%2?1:-1}))],minus=cycle.filter(c=>c.sign<0),theta=Math.min(...minus.map(c=>s.x[Math.floor(c.cell/n)][c.cell%n]));
  const delta=cycle.reduce((v,c)=>v+c.sign*s.cost[Math.floor(c.cell/n)][c.cell%n],0);
  return {i,j,enter,cycle,theta,delta,change:delta*theta};
}
export function pivot(s,i,j){
  if(s.phase!=='plan')return null;const p=supplyInfo(s,i,j);if(!p)return null;
  const n=s.towers.length,before=supplyCost(s),loadingBefore=loadingTime(s),leave=Math.min(...p.cycle.filter(c=>c.sign<0&&s.x[Math.floor(c.cell/n)][c.cell%n]===p.theta).map(c=>c.cell));
  for(const c of p.cycle)s.x[Math.floor(c.cell/n)][c.cell%n]+=c.sign*p.theta;s.basis=s.basis.filter(c=>c!==leave);s.basis.push(p.enter);
  replan(s,false);s.transportLast={...p,before,after:supplyCost(s),loadingBefore,loadingAfter:loadingTime(s)};return s.transportLast;
}
export function leg(s,a,b,start){const d=dist(a,b),zone=(a[0]+b[0])/2>450,traffic=zone&&Math.sin(start*.38+s.wave*1.7)>0?1.65:1;return {from:a,to:b,start,end:start+d/240*traffic,traffic};}
export const loadingTime=s=>1+1.15*supplyCost(s)/Math.max(1,s.stock[0]+s.stock[1]);
export function trip(s,i,route=s.routes[i]){
  let time=loadingTime(s),from=SOURCES[i],value=0;const legs=[],deliveries=[];
  for(const id of [...route,0]){const tower=s.towers.find(t=>t.id===id),to=tower?PADS[tower.pad]:SOURCES[i],l=leg(s,from,to,time);legs.push(l);time=l.end;
    if(tower){const j=s.towers.indexOf(tower),q=s.x[i][j];deliveries.push({id,time,quantity:q*2});value+=time*q*(tower.type==='gun'?1.3:1);time+=.2;}from=to;
  }return {legs,deliveries,time,value:value+time*.6};
}
export const routeValue=(s,routes=s.routes)=>routes.reduce((v,r,i)=>v+trip(s,i,r).value,0);
export function setRoute(s,truck,route){
  if(s.phase!=='plan'||![0,1].includes(truck)||!Array.isArray(route))return false;
  const expected=s.towers.filter((_,j)=>s.x[truck][j]>0).map(t=>t.id);
  if(route.length!==expected.length||new Set(route).size!==route.length||route.some(id=>!expected.includes(id)))return false;
  const before=routeValue(s);if(!s.best)s.best={routes:clone(s.routes),value:before};
  s.routes[truck]=[...route];const after=routeValue(s);if(after<s.best.value)s.best={routes:clone(s.routes),value:after};
  s.last=null;s.routeLast={before,after};return true;
}
export function search(s,truck=0,pair=null){
  if(s.phase!=='plan'||s.search<=0||s.routes[truck].length<2)return null;
  const random=rng(2197+s.wave*557+s.attempts*149),routes=clone(s.routes),r=routes[truck];
  let a,b;if(pair){a=r.indexOf(pair[0]);b=r.indexOf(pair[1]);if(a<0||b<0||a===b)return null;}else{a=Math.floor(random()*r.length);b=Math.floor(random()*(r.length-1));if(b>=a)b++;}
  [r[a],r[b]]=[r[b],r[a]];const before=routeValue(s),after=routeValue(s,routes),delta=after-before,u=random(),T=s.temperature;
  if(!s.best)s.best={routes:clone(s.routes),value:before};const accepted=accept(delta,T,u);if(accepted)s.routes=routes;
  if(accepted&&after<s.best.value)s.best={routes:clone(routes),value:after};s.last={delta,before,after,T,u,p:delta<=0?1:Math.exp(-delta/T),accepted,truck,ids:[r[a],r[b]]};
  s.search--;s.attempts++;s.temperature=Math.max(.1,T*s.cooling);return s.last;
}
export function restore(s){if(s.phase==='plan'&&s.best){s.routes=clone(s.best.routes);return true;}return false;}
export function setTemperature(s,T){if(s.phase==='plan'&&[.1,10,35].includes(T))s.temperature=T;}
export function waveEnemies(s){const w=WAVES[s.wave];return Array.from({length:w.count},(_,k)=>{const boss=s.wave===5&&k===w.count-1,armored=(s.wave===2||s.wave>=3&&k%3===0)&&!boss,fast=s.wave===1||s.wave>=3&&k%3===1;return {id:k+1,spawn:2+k*w.gap,hp:boss?650:w.hp*(armored?1.3:1),maxHp:boss?650:w.hp*(armored?1.3:1),speed:boss?24:w.speed*(fast?1.15:1),armor:boss?6:armored?5:0,kind:boss?'boss':armored?'armor':fast?'runner':'scout',damage:boss?8:armored?2:1,reward:boss?50:armored?9:6,progress:0,slowUntil:0};});}
export function launch(s){if(s.phase!=='plan'||!s.towers.length)return false;s.phase='battle';s.time=0;s.remainder=0;s.queue=waveEnemies(s);s.enemies=[];s.shots=[];s.events=[];s.waveKills=0;s.waveLeaks=0;s.paused=false;s.trucks=[0,1].map(i=>({i,trip:trip(s,i),elapsed:0,done:[],loops:0}));for(const t of s.towers){t.ammo=3;t.cooldown=0;t.empty=0;t.fired=0;}return true;}
export function truckPosition(truck){const route=truck.trip;let p=SOURCES[truck.i];for(const l of route.legs){if(truck.elapsed<l.start)return p;if(truck.elapsed<=l.end){const f=l.end===l.start?1:(truck.elapsed-l.start)/(l.end-l.start);return l.from.map((v,k)=>v+(l.to[k]-v)*f);}p=l.to;}return p;}
function step(s,dt){
  s.time+=dt;s.shots=s.shots.filter(v=>v.until>s.time);
  while(s.queue.length&&s.queue[0].spawn<=s.time)s.enemies.push(s.queue.shift());
  for(const truck of s.trucks){truck.elapsed+=dt;for(const d of truck.trip.deliveries)if(d.time<=truck.elapsed&&!truck.done.includes(d.id)){const t=s.towers.find(t=>t.id===d.id);t.ammo=Math.min(demand(t)*21,t.ammo+d.quantity);truck.done.push(d.id);s.events.push({time:s.time,text:`Подвоз к башне ${t.pad+1}: +${d.quantity}`});}if(truck.elapsed>=truck.trip.time){truck.elapsed-=truck.trip.time;truck.done=[];truck.loops++;}}
  for(const e of s.enemies)e.progress+=e.speed*(e.slowUntil>s.time?.55:1)*dt;
  for(const t of s.towers){
    const p=PADS[t.pad],st=stats(t);t.cooldown=Math.max(0,t.cooldown-dt);const targets=s.enemies.filter(e=>e.hp>0&&e.progress<ROAD_LENGTH&&dist(p,roadPoint(e.progress))<=st.range);
    if(targets.length&&t.ammo<1)t.empty+=dt;
    if(t.cooldown>0||t.ammo<1||!targets.length)continue;
    targets.sort((a,b)=>t.priority==='strong'?b.hp-a.hp:b.progress-a.progress);const target=targets[0],hit=roadPoint(target.progress);t.ammo--;t.cooldown=st.rate;t.fired++;
    const victims=t.type==='mortar'?s.enemies.filter(e=>e.hp>0&&dist(roadPoint(e.progress),hit)<65):[target];
    for(const e of victims){e.hp-=Math.max(1,st.damage-(t.type==='gun'?e.armor:e.armor*.2));if(t.type==='frost')e.slowUntil=s.time+2.6;}
    s.shots.push({from:p,to:hit,type:t.type,until:s.time+.2});
  }
  const active=[];for(const e of s.enemies){if(e.hp<=0){s.coins+=e.reward;s.kills++;s.waveKills++;s.events.push({time:s.time,text:`Противник уничтожен: +${e.reward} монет`});}else if(e.progress>=ROAD_LENGTH){s.hp=Math.max(0,s.hp-e.damage);s.leaks++;s.waveLeaks++;s.events.push({time:s.time,text:`Прорыв: −${e.damage} HP`});}else active.push(e);}s.enemies=active;s.events=s.events.slice(-8);
  if(s.hp<=0)s.phase='lost';else if(!s.queue.length&&!s.enemies.length){s.coins+=WAVES[s.wave].bonus;s.phase=s.wave===WAVES.length-1?'won':'result';}
}
export function tick(s,dt){if(s.phase!=='battle'||s.paused||!Number.isFinite(dt)||dt<=0)return;s.remainder=(s.remainder||0)+dt;while(s.remainder>=.025-1e-10&&s.phase==='battle'){s.remainder=Math.max(0,s.remainder-.025);step(s,.025);}}
export function next(s){if(s.phase!=='result')return false;s.wave++;s.phase='plan';s.shots=[];s.search=24;s.attempts=0;s.temperature=10;s.training=false;s.lesson=5;replan(s,false);return true;}
