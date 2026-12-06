export const cellName=id=>`${id<2?'Северный':'Южный'} → ${id%2?'Бета':'Альфа'}`;
export function inspectCycle(x,cells){
 if(!Array.isArray(cells)||cells.length>4||cells.some(id=>!Number.isInteger(id)||id<0||id>3)||new Set(cells).size!==cells.length)return {ok:false,error:'Каждое направление входит в цикл один раз.'};
 if(!cells.length)return {ok:true,complete:false};
 if(x.flat()[cells[0]]!==0)return {ok:false,error:'Начни с пустого направления: именно оно входит в новый план.'};
 const axes=[];
 for(let k=1;k<cells.length;k++){
  const a=cells[k-1],b=cells[k],axis=Math.floor(a/2)===Math.floor(b/2)?'row':a%2===b%2?'column':null;
  if(!axis)return {ok:false,error:'По диагонали баланс не сохранить. Выбери путь того же склада или того же отряда.'};
  if(axes.at(-1)===axis)return {ok:false,error:'Чередуй склад и отряд, чтобы замкнуть обмен.'};axes.push(axis);
 }
 if(cells.length<4)return {ok:true,complete:false};
 const a=cells[3],b=cells[0],last=Math.floor(a/2)===Math.floor(b/2)?'row':a%2===b%2?'column':null;
 if(!last||last===axes.at(-1)||last===axes[0])return {ok:false,error:'Последнее направление должно замкнуть цикл.'};
 return {ok:true,complete:true,cycle:cells.map((cell,k)=>({cell,sign:k%2?-1:1})),theta:Math.min(x.flat()[cells[1]],x.flat()[cells[3]])};
}
export function potentials(x,cost){
 const u=[0,null],v=[null,null];
 for(let pass=0;pass<4;pass++)for(let i=0;i<2;i++)for(let j=0;j<2;j++)if(x[i][j]>0){if(u[i]!==null&&v[j]===null)v[j]=cost[i][j]-u[i];if(v[j]!==null&&u[i]===null)u[i]=cost[i][j]-v[j];}
 return {u,v,reduced:cost.map((r,i)=>r.map((c,j)=>u[i]===null||v[j]===null?null:c-u[i]-v[j]))};
}
export function pivot(x,cost,cells,quantity){
 const check=inspectCycle(x,cells);if(!check.ok)return check;if(!check.complete)return {ok:false,error:'Сначала выбери четыре направления замкнутого цикла.'};
 if(!Number.isInteger(quantity)||quantity<=0)return {ok:false,error:'Введи целое положительное число батарей.'};
 const minus=cells.filter((_,k)=>k%2).map(id=>x.flat()[id]);
 if(quantity>check.theta)return {ok:false,error:`Нельзя забрать больше имеющегося: в уменьшаемых поставках ${minus.join(' и ')} батарей. План сохранён.`};
 if(quantity<check.theta)return {ok:false,error:`Баланс сохранится, но шаг метода ещё не завершится: обе уменьшаемые поставки останутся ненулевыми. Выбери меньшую из ${minus.join(' и ')}.`};
 const next=x.map(r=>[...r]),unitDelta=check.cycle.reduce((n,a)=>n+a.sign*cost[Math.floor(a.cell/2)][a.cell%2],0);
 for(const a of check.cycle)next[Math.floor(a.cell/2)][a.cell%2]+=a.sign*quantity;
 return {ok:true,x:next,cycle:check.cycle,theta:quantity,unitDelta,change:unitDelta*quantity,beforePotentials:potentials(x,cost),afterPotentials:potentials(next,cost)};
}
