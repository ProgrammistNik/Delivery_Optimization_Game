import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const issues=[];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('pageerror',e=>issues.push(e.message));page.on('response',r=>{if(r.status()>=400)issues.push(r.url()+': '+r.status());});
 await page.goto(base+'/game/');await page.locator('#theta').waitFor();
 await page.locator('#content').screenshot({path:'site/assets/screens/prototype-lesson.png'});
 await page.fill('#theta','7');await page.fill('#estimate','53');await page.click('#checkSupply');
 assert.match(await page.locator('#feedback').innerText(),/отрицательной/);
 await page.fill('#theta','6');await page.click('#checkSupply');await page.click('#continueSupply');
 await page.fill('#theta','4');await page.fill('#estimate','61');await page.click('#checkSupply');await page.click('#continueSupply');
 for(const action of ['accept','reject','accept','reject']){await page.click('#'+action);await page.click('#continueAnneal');}
 await page.locator('#dispatch').waitFor();
 await page.click('#dispatch');assert.match(await page.locator('#result').innerText(),/Бюджет превышен/);
 await page.locator('#supply').fill('6');await page.locator('#supply').dispatchEvent('input');
 for(const j of [0,1]){await page.click('[data-move="'+j+',2,-1"]');await page.click('[data-move="'+j+',1,-1"]');await page.click('[data-move="'+j+',2,-1"]');}
 await page.click('#dispatch');assert.match(await page.locator('#result').innerText(),/Смена выполнена/);
 await page.click('#compare');assert.match(await page.locator('#comparison').innerText(),/296,6/);
 const download=page.waitForEvent('download');await page.click('#download');assert.equal((await download).suggestedFilename(),'delivery-result.json');
 mkdirSync('site/assets/screens',{recursive:true});
 await page.screenshot({path:'site/assets/screens/prototype-desktop.png',fullPage:true});
 await page.locator('.layout.wide').screenshot({path:'site/assets/screens/prototype-plan.png'});
 await page.selectOption('#mission','readiness');await page.locator('#supply').fill('1');await page.locator('#supply').dispatchEvent('input');
 for(const j of [0,1])await page.click('[data-move="'+j+',1,-1"]');
 await page.click('#dispatch');await page.click('#compare');assert.match(await page.locator('#comparison').innerText(),/улучшил результат/);
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 mobile.on('pageerror',e=>issues.push(e.message));
 await mobile.goto(base+'/game/');await mobile.locator('#theta').waitFor();await mobile.click('[data-tab="shift"]');
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await mobile.click('[data-move="0,1,-1"]');await mobile.click('#dispatch');await mobile.click('#compare');
 await mobile.screenshot({path:'site/assets/screens/prototype-mobile.png',fullPage:true});
 await page.reload();await page.locator('#theta').waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('delivery-v02')).anneal),true);
 assert.deepEqual(issues,[]);console.log('Prototype: lessons, mistakes, routes, supply, budget, comparison, export, mobile and persistence passed');
}finally{await browser.close();}

