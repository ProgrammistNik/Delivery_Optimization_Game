import {HOME,TARGETS,NAMES,ZONES,zoneAt} from './engine.js?v=0.13.0';
const C=['#ffb45c','#6bd3ed'];
const TAU=Math.PI*2;
let labelScale=1;
function circle(c,p,r,color){c.fillStyle=color;c.beginPath();c.arc(...p,r,0,TAU);c.fill();}
function path(c,ps,color,width,dash=[]){c.strokeStyle=color;c.lineWidth=width;c.setLineDash(dash);c.beginPath();ps.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke();c.setLineDash([]);}
function text(c,s,p,size=13,color='#d7e8e9'){c.font=`600 ${Math.max(14,size<=14?size*labelScale:size)}px Golos,sans-serif`;c.fillStyle=color;c.textAlign='center';c.fillText(s,...p);}
function block(c,x,y,w,h){c.fillStyle='#77939c2a';c.fillRect(x+6,y+8,w,h);c.fillStyle='#2d4559';c.fillRect(x,y,w,h);c.fillStyle='#456078';c.fillRect(x,y,w,h-8);c.fillStyle='#7497a6';c.fillRect(x+7,y+6,w-14,4);}
function supplyMap(c,s,clock,compact){
 const sources=[[160,170],[160,470]],destinations=[[840,170],[840,470]],labels=[[490,130],[410,280],[630,263],[490,510]];
 text(c,'ПОДВОЗ К ОТРЯДАМ',[500,48],compact?30:24,'#edf6ff');
 text(c,s.supplyLocked?'План отправлен: время вылета изменилось':'Выбирай направления в панели снабжения',[500,90],compact?24:16,'#bdcfdd');
 for(let id=0;id<4;id++){
  const i=Math.floor(id/2),j=id%2,q=s.x[i][j],k=s.supplyDraft.cells.indexOf(id),selected=k>=0,color=selected?(k%2?'#ffb45c':'#a0f1b8'):'#7993a6';
  path(c,[sources[i],destinations[j]],color,selected?5:2,q?[]:[7,7]);
  if(q){const t=(clock*.12+id*.23)%1;circle(c,[sources[i][0]+680*t,sources[i][1]+(destinations[j][1]-sources[i][1])*t],5,color);}
  const [x,y]=labels[id];c.fillStyle='#122537';c.beginPath();c.roundRect(x-85,y-25,170,50,12);c.fill();
  text(c,`${selected?(k%2?'− ':'+ '):''}${q} × ${s.config.cost[i][j]}`,[x,y+7],compact?28:23,color);
 }
 sources.forEach((p,i)=>{circle(c,p,43,'#304d65');text(c,i?'Южный':'Северный',[p[0],p[1]+9],compact?26:21);text(c,`${s.config.supply[i]} батарей`,[p[0],p[1]+80],compact?27:18);});
 destinations.forEach((p,j)=>{circle(c,p,43,C[j]);text(c,j?'Бета':'Альфа',[p[0],p[1]+9],compact?26:21,'#152c40');text(c,`${s.config.demand[j]} батарей`,[p[0],p[1]+80],compact?27:18,C[j]);});
 text(c,s.supplyLocked?`Вылет: Альфа ${s.units[0].ready} с · Бета ${s.units[1].ready} с`:'Количество × тариф · зелёный + · оранжевый −',[500,610],compact?26:17,'#d7e8e9');
}
export function render(canvas,s,clock,menu){
 const c=canvas.getContext('2d'),rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
 labelScale=rect.width<600?1000/rect.width:1;const compact=rect.width<600;
 const w=Math.round(rect.width*ratio),h=Math.round(rect.height*ratio);if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
 c.setTransform(w/1000,0,0,h/640,0,0);c.lineCap='round';c.lineJoin='round';
 c.fillStyle='#182c41';c.fillRect(0,0,1000,640);
 const g=c.createLinearGradient(0,0,1000,640);g.addColorStop(0,'#153448');g.addColorStop(.55,'#263a52');g.addColorStop(1,'#342f4b');c.fillStyle=g;c.fillRect(0,0,1000,640);
 if(s.supplyDraft&&!menu){supplyMap(c,s,clock,compact);return;}
 path(c,[[0,95],[180,100],[290,70],[420,100],[650,55],[1000,85]],'#101e31',40);path(c,[[0,95],[180,100],[290,70],[420,100],[650,55],[1000,85]],'#254a62',27);
 path(c,[[0,565],[290,590],[440,550],[700,585],[1000,560]],'#18243b',35);
 for(let i=0;i<70;i++){const x=(i*173)%1000,y=(i*91)%640;circle(c,[x,y],i%3+1,'#7ba1b536');}
 path(c,[[95,215],[355,155],[640,135],[810,265],[840,420],[610,490],[330,440],[95,425]],'#3e5b6d',30);
 path(c,[[355,155],[330,440]],'#36566a',24);path(c,[[640,135],[610,490]],'#36566a',24);
 for(const a of [[220,255,65,65],[250,350,28,30],[580,310,65,70],[875,155,60,55],[850,500,40,35],[35,315,55,35],[475,115,45,38],[140,510,70,23]])block(c,...a);
 for(let i=0;i<20;i++){const x=(i*157+30)%1000,y=i%2?610:30;path(c,[[x,y],[x,y-12]],'#526d6d',3);circle(c,[x,y-18],10,'#1f4a52');circle(c,[x-4,y-22],7,'#34616b');}
 for(let j=0;j<2;j++){
  const p=HOME[j];c.strokeStyle=C[j];c.lineWidth=3;c.beginPath();c.roundRect(p[0]-36,p[1]-31,72,62,7);c.stroke();circle(c,p,22,'#203d52');text(c,'H',[p[0],p[1]+7],24,C[j]);text(c,'ЭВАКУАЦИЯ',[p[0],p[1]+73],11,C[j]);
 }
 for(const z of ZONES){const a=zoneAt(z,s.time+s.config.offset),warning=a.phase<2,blast=a.phase>=2&&a.phase<2.8;
  if(warning||blast){circle(c,a.p,a.r,blast?'#ed724366':'#e26f482b');c.strokeStyle=blast?'#fb916d':'#f39570';c.lineWidth=2;c.setLineDash([6,5]);c.beginPath();c.arc(...a.p,a.r,0,TAU);c.stroke();c.setLineDash([]);text(c,blast?'УДАР':`${compact?'':'УДАР ЧЕРЕЗ '}${(2-a.phase).toFixed(1)} c`,[a.p[0],a.p[1]-a.r-10],12,'#ffb298');}
  else{c.strokeStyle='#7b9da650';c.lineWidth=1;c.beginPath();c.arc(...a.p,a.r,0,TAU);c.stroke();}
 }
 for(const u of s.units){
  if(u.returned)continue;
  const ps=[u.p,...u.route.map(id=>TARGETS[u.j][id]),HOME[u.j]];
  path(c,ps,C[u.j]+(u.j===s.selected?'c0':'55'),u.j===s.selected?2.5:1.5,[7,7]);
 }
 if(s.preview){const u=s.units[s.preview.j];path(c,[u.p,...s.preview.route.map(id=>TARGETS[u.j][id]),HOME[u.j]],'#bff5b1',4,[12,5]);text(c,'ПУНКТИР: ПРОСМОТР ОБМЕНА',[500,70],13,'#bff5b1');}
 TARGETS.forEach((row,j)=>row.forEach((p,i)=>{
  const u=s.units[j],done=u.visited.includes(i),next=u.route[0]===i;
  circle(c,[p[0]+3,p[1]+8],23,'#4e79822a');circle(c,p,next?25:21,done?'#24473e':'#18374b');
  c.strokeStyle=done?'#73b5a2':C[j];c.lineWidth=next?3:1.5;c.beginPath();c.arc(...p,next?25:21,0,TAU);c.stroke();
  if(done){path(c,[[p[0]-7,p[1]],[p[0]-1,p[1]+5],[p[0]+9,p[1]-7]],'#92d8b8',3);}else{
   circle(c,[p[0],p[1]-5],5,C[j]);path(c,[[p[0]-7,p[1]+9],[p[0],p[1]+2],[p[0]+7,p[1]+9]],C[j],3);
  }
  text(c,done?'В ОТРЯДЕ':NAMES[j][i],[p[0],p[1]+43],11,done?'#8fcdb7':C[j]);
 }));
 for(const e of s.enemies){
  if(e.hp<=0){path(c,[[e.p[0]-9,e.p[1]-7],[e.p[0]+9,e.p[1]+7]],'#83999d',4);text(c,'Помехи',[e.p[0],e.p[1]+40],10,'#b8c5ce');continue;}
  const [x,y]=e.p;circle(c,[x+3,y+6],21,'#53798344');circle(c,e.p,20,'#566471');
  c.save();c.translate(x,y);c.rotate(-.5);c.fillStyle='#b9443f';c.fillRect(0,-5,28,10);c.restore();circle(c,e.p,7,'#db6855');
  c.fillStyle='#637b82';c.fillRect(x-20,y-29,40,4);c.fillStyle='#bf5347';c.fillRect(x-20,y-29,e.hp/32*40,4);text(c,compact?'Помехи':'ПЕРЕХВАТЧИК',[x,y+40],10,'#ffb3a3');
 }
 for(const u of s.units){
  const [x,y]=u.p;c.save();c.translate(x,y);circle(c,[3,10],22,'#526f7c33');
  if(u.j===s.selected){c.strokeStyle=C[u.j];c.lineWidth=2;c.beginPath();c.arc(0,0,30,0,TAU);c.stroke();}
  const bob=s.paused?0:Math.sin(clock*6+u.j)*1.5;c.translate(0,bob);
  path(c,[[-19,-10],[19,10]],'#59747a',4);path(c,[[-19,10],[19,-10]],'#59747a',4);
  for(const a of [-19,19])for(const b of [-10,10]){circle(c,[a,b],7,'#f8f2dd');path(c,[[a-9,b],[a+9,b]],'#91aeb6',2);}
  c.fillStyle=C[u.j];c.beginPath();c.roundRect(-13,-12,26,24,7);c.fill();circle(c,[4,-3],4,'#eaf2df');
  c.restore();text(c,u.j?'БЕТА':'АЛЬФА',[x,y-39],12,C[u.j]);
  c.fillStyle='#70929d';c.fillRect(x-20,y+28,40,5);c.fillStyle=u.hp<16?'#bc4a42':C[u.j];c.fillRect(x-20,y+28,u.hp/50*40,5);
  if(s.time<u.ready)text(c,`${compact?'':'ЗАРЯДКА '}${Math.ceil(u.ready-s.time)} c`,[x,y+51],10,'#b5cad5');
  if(u.carry)text(c,`${u.carry} / 3 спасены`,[x,y+51],11,C[u.j]);
 }
 for(const shot of s.shots)path(c,[shot.a,shot.b],shot.side===2?'#bd4843':C[shot.side],3);
 for(const e of s.effects){const t=(s.time-e.time)/.8;c.globalAlpha=1-t;c.strokeStyle=e.type==='hit'||e.type==='artillery'?'#d35840':'#469a94';c.lineWidth=3;c.beginPath();c.arc(...e.p,e.type==='artillery'?e.r*t:10+t*25,0,TAU);c.stroke();c.globalAlpha=1;}
 if(s.paused&&!menu){text(c,'ТАКТИЧЕСКАЯ ПАУЗА',[500,40],14,'#c3dce6');}

}
