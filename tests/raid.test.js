import test from 'node:test';
import assert from 'node:assert/strict';
import {makePlan,planScore,chargeFor,pivotPlan,reverseSupply,swapPlan,probePlan,createRaid,stepRaid,dash,pulse,extract} from '../site/game/raid/world.js';
import {supplyErrors,routeErrors,evaluate} from '../app/src/model.js';
test('raid sectors use valid shared models; supply changes real charge and launch times',()=>{for(let sector=1;sector<=12;sector++){const p=makePlan(sector),before=planScore(p),charge=chargeFor(p);assert.deepEqual(supplyErrors(p.scene,p.x),[]);assert.deepEqual(routeErrors(p.scene,p.routes),[]);pivotPlan(p);assert.ok(planScore(p).supply<=before.supply);assert.ok(chargeFor(p)>=charge);reverseSupply(p);assert.deepEqual(supplyErrors(p.scene,p.x),[]);}const p=makePlan(3),before=planScore(p).ready;reverseSupply(p);assert.notDeepEqual(planScore(p).ready,before);});
test('transport and annealing actions preserve feasibility and update the flown path',()=>{const p=makePlan(2),r=p.routes[0][0];const candidate=swapPlan(p,0,r[0],r[1]);const before=planScore(p).total;assert.ok(Math.abs(candidate.delta-(evaluate(p.scene,p.x,candidate.routes).total-before))<1e-8);const event=probePlan(p,candidate);assert.equal(event.accepted,event.delta<=0||event.u<Math.exp(-event.delta/event.temperature));assert.deepEqual(routeErrors(p.scene,p.routes),[]);const game=createRaid(p);assert.equal(game.score.total,planScore(p).total);});
test('convoy deliveries follow mathematical visit and service times',()=>{const p=makePlan(1),g=createRaid(p);g.spawn=1e6;g.wave=1e6;for(let i=0;i<2200;i++){stepRaid(g,{x:0,y:0},.025);for(let j=0;j<2;j++){const expected=g.trip.details[j].visits.filter(v=>g.t>=v.start+p.scene.depots[j].customers[v.id-1].service).map(v=>v.id);assert.deepEqual(g.drones[j].delivered,expected);}}assert.equal(g.lit.length,4);assert.equal(extract(g),false);g.player.x=g.portal.x;g.player.y=g.portal.y;assert.equal(extract(g),true);assert.equal(g.status,'won');});
test('combat pulse spends charge, heals living nearby drones, and does not resurrect destroyed drones',()=>{const g=createRaid(makePlan(1));g.drones[0].x=g.player.x;g.drones[0].y=g.player.y;g.drones[0].hp=30;g.drones[1].hp=0;g.enemies.push({x:g.player.x+10,y:g.player.y,hp:100});const count=g.charge;assert.equal(pulse(g),true);assert.equal(g.charge,count-1);assert.equal(g.drones[0].hp,65);assert.equal(g.drones[1].hp,0);assert.equal(g.enemies[0].hp,25);assert.equal(pulse(g),false);});
test('dash has cooldown, movement bounds, and a destroyed player loses',()=>{const g=createRaid(makePlan(1));assert.equal(dash(g,1,0),true);assert.equal(dash(g,1,0),false);for(let i=0;i<100;i++)stepRaid(g,{x:1,y:0},.05);assert.ok(g.player.x<=1575);g.player.hp=0;stepRaid(g,{},.01);assert.equal(g.status,'lost');const time=g.t;stepRaid(g,{},.05);assert.equal(g.t,time);});

test('raid frame timing does not duplicate caches and axis dash does not drift',()=>{
 const g=createRaid(makePlan(1));stepRaid(g,{x:0,y:0},.016);stepRaid(g,{x:0,y:0},.04);assert.equal(g.loot.length,7);
 g.player.angle=0;assert.equal(dash(g,0,-1),true);assert.equal(g.player.dashX,0);assert.equal(g.player.dashY,-1);
});
test('third sector spawns one guardian and radial projectiles',()=>{
 const g=createRaid(makePlan(3));g.t=22;g.spawn=1e6;g.wave=1e6;stepRaid(g,{x:0,y:0},.05);assert.equal(g.enemies.filter(e=>e.kind==='boss').length,1);
 g.enemies[0].attack=0;stepRaid(g,{x:0,y:0},.05);assert.equal(g.bullets.length,12);assert.equal(g.enemies.filter(e=>e.kind==='boss').length,1);
});
