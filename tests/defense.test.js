import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../site/game/defense/engine.js';

const permutations=a=>a.length<2?[a]:a.flatMap((v,i)=>permutations(a.filter((_,k)=>k!==i)).map(r=>[v,...r]));
const supply=s=>{const zero=s.x.flat().indexOf(0),cells=[zero,zero^1,zero^3,zero^2];return E.sendSupply(s,cells,Math.min(s.x.flat()[cells[1]],s.x.flat()[cells[3]]));};
const swap=(s,j,a,b)=>{assert.ok(E.propose(s,j,a,b));return E.calculate(s);};

test('supply preserves physical balances and changes departure and route conditions',()=>{
  for(let w=0;w<3;w++){
    const s=E.create(w),before=E.evaluate(s),ready=E.readiness(s.x),r=supply(s);
    assert.ok(r.ok);assert.ok(r.change<0);
    assert.deepEqual(s.x.map(row=>row.reduce((a,b)=>a+b)),s.config.supply);
    assert.deepEqual(s.x[0].map((_,j)=>s.x[0][j]+s.x[1][j]),s.config.demand);
    for(let j=0;j<2;j++)assert.equal(Array.from({length:s.config.count},(_,id)=>E.charges(s,j,id)).reduce((a,b)=>a+b),s.config.demand[j]);
    assert.notDeepEqual(E.readiness(s.x),ready);assert.notEqual(E.evaluate(s).value,before.value);
    const done=E.clone(s);assert.equal(supply(s).ok,false);assert.deepEqual(s,done);
  }
  const s=E.create(),before=E.clone(s);
  assert.equal(E.sendSupply(s,[3,2,0,1],7).ok,false);assert.deepEqual(s,before);
  assert.equal(E.sendSupply(s,[3,0,2,1],6).ok,false);assert.deepEqual(s,before);
});

test('tutorial uses actual annealing probabilities and restores a plan defending all posts',()=>{
  const s=E.create(0,100,true);supply(s);
  assert.ok(swap(s,1,2,0).accepted);assert.ok(swap(s,1,1,2).accepted);
  const best=E.clone(s.routes),cold=swap(s,0,1,2);assert.ok(cold.delta>0);assert.equal(cold.accepted,false);
  E.heat(s);const hot=swap(s,0,1,2);assert.ok(hot.accepted);assert.equal(hot.accepted,hot.u<Math.exp(-hot.delta/hot.temperature));
  assert.ok(s.temperature*.78**s.step<hot.temperature);E.restore(s);assert.deepEqual(s.routes,best);
  assert.equal(s.scans,8);assert.ok(E.launch(s));E.tick(s,100);
  assert.equal(s.phase,'result');assert.equal(s.hp,100);assert.equal(s.resolved.filter(e=>e.type==='attack'&&e.blocked).length,6);
});

test('every successful forecast matches the same ordered battle events, regardless of speed',()=>{
  for(let w=0;w<3;w++){
    const s=E.create(w);supply(s);
    const routes=permutations(Array.from({length:s.config.count},(_,i)=>i));
    for(let n=0;n<routes.length;n++){
      const a=E.clone(s);a.routes=[routes[n],routes[(n*7)%routes.length]];
      const plan=E.evaluate(a);if(plan.remaining<0)continue;
      const expected=plan.journeys.reduce((damage,r,j)=>damage+r.arrivals.reduce((sum,e)=>sum+(e.time>a.config.deadlines[j][e.id]+1e-8?a.config.damage[j][e.id]:0),0),0);
      const b=E.clone(a);assert.ok(E.launch(a));assert.ok(E.launch(b));
      E.tick(a,200);while(b.phase==='battle')E.tick(b,.05);
      assert.equal(a.hp,Math.max(0,100-expected));assert.equal(b.hp,a.hp);assert.deepEqual(b.resolved,a.resolved);
    }
  }
});

test('all waves have attainable full defenses and untreated routes give a different result',()=>{
  let hp=100;
  for(let w=0;w<3;w++){
    const s=E.create(w,hp);supply(s);
    const routes=permutations(Array.from({length:s.config.count},(_,i)=>i));
    s.routes=[0,1].map(j=>routes.reduce((best,r)=>E.journey(s,j,r).value<E.journey(s,j,best).value?r:best,routes[0]));
    assert.ok(E.launch(s));E.tick(s,200);hp=s.hp;assert.equal(hp,100);
    if(w<2){const n=E.next(s);assert.equal(n.hp,hp);assert.equal(n.training,false);}
    else assert.equal(s.phase,'won');
  }
  const s=E.create();assert.equal(E.launch(s),false);supply(s);assert.ok(E.launch(s));E.tick(s,200);assert.ok(s.hp<100);
});

test('last wave has a strict swap local minimum and a real worsening step can escape it',()=>{
  const s=E.create(2);supply(s);const initial=E.journey(s,0).value;
  for(let a=0;a<5;a++)for(let b=a+1;b<5;b++){
    const q=E.clone(s);E.propose(q,0,a,b);assert.ok(E.evaluate(q,q.preview.routes).value>E.evaluate(q).value);
  }
  let up;for(let attempt=0;attempt<4;attempt++){E.heat(s);up=swap(s,0,2,1);assert.ok(up.delta>0);if(up.accepted)break;}assert.ok(up.accepted);
  const down=swap(s,0,3,2);assert.ok(down.accepted);assert.ok(E.journey(s,0).value<initial);
  assert.deepEqual(s.routes[0],[0,1,2,3,4]);
});

test('limited search cannot be refilled by reheating, and a proposal costs no attempt until evaluated',()=>{
  const s=E.create();supply(s);const original=E.clone(s.routes);
  E.propose(s,1,0,2);assert.equal(s.scans,12);assert.deepEqual(s.routes,original);
  for(let n=0;n<12;n++){E.propose(s,0,0,1);E.heat(s);assert.ok(E.calculate(s));}
  assert.equal(s.scans,0);const attempts=s.attempts;E.heat(s);assert.equal(E.propose(s,0,0,1),null);assert.equal(E.calculate(s),null);assert.equal(s.attempts,attempts);
});

test('loss, pause, replay state and terminal wave transitions preserve HP',()=>{
  const s=E.create(0,10);supply(s);assert.ok(E.launch(s));s.paused=true;const stopped=E.clone(s);E.tick(s,20);assert.deepEqual(s,stopped);
  s.paused=false;E.tick(s,100);assert.equal(s.phase,'lost');assert.equal(s.hp,0);assert.equal(E.next(s),null);
  const finished=E.clone(s);E.tick(s,100);assert.deepEqual(s,finished);assert.equal(E.launch(s),false);
  const replay=E.create(s.wave,s.initialHp);assert.equal(replay.hp,10);
});
