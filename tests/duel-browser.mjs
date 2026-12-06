import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import {evaluate} from '../site/game/solver/model.js';
import {exact} from '../site/game/solver/exact.js';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173',capture=process.env.SAVE_SCREENSHOTS!=='0';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const issues=[],rounds=[];mkdirSync('site/assets/screens',{recursive:true});
const snap=p=>p.evaluate(()=>window.duelSnapshot());
const shot=async(p,name)=>{if(capture)await p.screenshot({path:`site/assets/screens/duel-${name}.png`,fullPage:true});};
async function proposal(page,smart=true){const s=await snap(page);let best={value:Infinity,j:0,a:1,b:2};for(let j=0;j<2;j++){const route=s.routes[j][0];for(let a=0;a<route.length;a++)for(let b=a+1;b<route.length;b++){const routes=structuredClone(s.routes);[routes[j][0][a],routes[j][0][b]]=[routes[j][0][b],routes[j][0][a]];const value=evaluate(s.scene,s.x,routes).total;if(value<best.value)best={value,j,a:route[a],b:route[b]};}}await page.click(`[data-node="${best.j},${best.a}"]`);await page.click(`[data-node="${best.j},${best.b}"]`);const p=(await snap(page)).pending;if(s.round===2&&s.decisions===0&&smart)await shot(page,'decision');const expected=p.delta<=0||p.u<p.probability;await page.click((smart?expected:!expected)?'#accept':'#reject');}
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>issues.push(e.message));page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url());});await page.goto(base+'/game/duel.html?inspect=1');await page.locator('#start').waitFor();await page.evaluate(()=>document.fonts.ready);await shot(page,'intro');await page.click('#sound');assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');await page.click('#sound');await page.click('#start');
 for(let round=1;round<=5;round++){
  const s=await snap(page),free=s.x.flat().indexOf(0),cells=[free,free^1,free^3,free^2],q=Math.min(...cells.filter((_,i)=>i%2).map(c=>s.x.flat()[c]));
  for(const c of cells)await page.click(`[data-cell="${c}"]`);
  if(round===1){await page.fill('#quantity',String(q+1));await page.click('#apply-cycle');assert.deepEqual((await snap(page)).x,s.x);assert.match(await page.locator('#feedback').innerText(),/отрицательной/);}
  await page.fill('#quantity',String(q));await page.click('#apply-cycle');const changed=await snap(page);if(exact(s.scene,{x:s.x}).score.total<exact(s.scene,{x:changed.x}).score.total)await page.click('#restore-supply');
  if(round===1)await shot(page,'supply');await page.click('#routes');assert.equal(await page.locator('#attack').isDisabled(),true);await page.click('[data-schedule="fast"]');
  for(let i=0;i<(round===1?24:8);i++)await proposal(page);
  if(round===1){assert.equal((await snap(page)).decisions,24);assert.equal((await snap(page)).errors,0);await shot(page,'routes');}
  await page.click('#attack');if(round===1){await page.waitForTimeout(1200);await page.click('#pause');const clock=(await snap(page)).clock;await page.waitForTimeout(250);assert.equal((await snap(page)).clock,clock);await shot(page,'battle');await page.click('#pause');await page.locator('#next').waitFor({timeout:15000});}else await page.click('#finish');
  const result=await snap(page);rounds.push({round,hp:result.hp,botHp:result.botHp,status:result.status,player:result.score.total,bot:result.bot.score.total});console.log(JSON.stringify(rounds.at(-1)));if(result.status!=='playing')break;
  if(round===1){await page.reload();await page.click('#continue');assert.equal((await snap(page)).round,2);}else await page.click('#next');
 }
 assert.equal((await snap(page)).status,'won');await shot(page,'result');const pending=page.waitForEvent('download');await page.click('#export');const file=await pending;const report=JSON.parse(readFileSync(await file.path(),'utf8'));assert.equal(report.version,'0.6');assert.equal(report.status,'won');assert.equal(report.rounds.length,rounds.length);await page.click('#rematch');assert.equal((await snap(page)).hp,60);assert.equal((await snap(page)).round,1);
 for(let round=1;round<=5;round++){await page.click('#routes');for(let i=0;i<3;i++)await proposal(page,false);await page.click('#attack');await page.click('#finish');if((await snap(page)).status!=='playing')break;await page.click('#next');}assert.equal((await snap(page)).status,'lost');await shot(page,'defeat');
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});mobile.on('pageerror',e=>issues.push(e.message));await mobile.goto(base+'/game/duel.html?inspect=1');await mobile.tap('#start');await mobile.tap('#routes');for(let i=0;i<3;i++)await proposal(mobile);assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await shot(mobile,'mobile');await mobile.tap('#attack');await mobile.locator('#next').waitFor({timeout:12000});assert.equal((await snap(mobile)).phase,'result');assert.deepEqual(issues,[]);
 if(capture)writeFileSync('docs/results/duel-browser.json',JSON.stringify({result:'passed',input:'Pointer, touch and input actions; readonly state snapshots; no state edits',rounds,checks:['manual cycle','invalid quantity','24 manual annealing decisions','no launch bypass','natural wave animation','pause','victory','defeat','rematch','reload resume','JSON export','touch layout','shared mathematical objective','no console or HTTP errors']},null,2)+'\n');console.log('Duel browser passed');
}finally{await browser.close();}
