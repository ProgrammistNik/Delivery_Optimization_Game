import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173';
const capture=process.env.SAVE_SCREENSHOTS!=='0';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
const issues=[];
async function screenshot(page,name){if(capture){mkdirSync('site/assets/screens',{recursive:true});await page.screenshot({path:`site/assets/screens/prototype-v03-${name}.png`,fullPage:true});}}
async function stops(page,n){for(const j of [0,1])for(let id=1;id<=n;id++){await page.focus(`#stop-${j}-${id}`);await page.keyboard.press('Enter');}}
async function final(page){await page.click('#dispatch');await page.locator('#pause').waitFor();await page.click('#finish');}
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 page.on('pageerror',e=>issues.push(e.message));page.on('response',r=>{if(r.status()>=400)issues.push(r.url()+': '+r.status());});
 await page.goto(base+'/game/lab.html');await page.locator('#start').waitFor();await screenshot(page,'start');
 await page.click('#start');await screenshot(page,'cargo');await page.click('#to-route');assert.equal(await page.locator('#dispatch').isDisabled(),true);
 await stops(page,2);await final(page);assert.match(await page.locator('.panel').innerText(),/Нужен другой план/i);
 await page.click('#retry');await page.click('#back-cargo');await page.click('#cargo-move');await page.click('#to-route');assert.match(await page.locator('#forecast').innerText(),/161/);
 await page.click('#stop-0-1');await page.click('#stop-0-2');assert.equal(await page.locator('#dispatch').isDisabled(),true);
 await page.click('[data-heat="40"]');await page.click('#try-path');assert.match(await page.locator('#search-log').innerText(),/принял ухудшение/);assert.equal(await page.locator('#best-path').isEnabled(),true);
 await page.click('#best-path');assert.match(await page.locator('#forecast').innerText(),/161/);
 await page.click('#stop-0-1');await page.click('#stop-0-2');await page.click('[data-heat="2"]');await page.click('#try-path');assert.match(await page.locator('#search-log').innerText(),/отклонил ухудшение/);
 await page.click('#dispatch');await page.click('#pause');const time=await page.locator('#trip-clock').innerText();await page.waitForTimeout(400);assert.equal(await page.locator('#trip-clock').innerText(),time);await page.click('#pause');
 await page.waitForTimeout(7000);await screenshot(page,'run');if(capture)await page.locator('.map-wrap').screenshot({path:'site/assets/screens/prototype-v03-map.png'});await page.locator('#retry').waitFor({timeout:20000});assert.match(await page.locator('.panel').innerText(),/Контракт выполнен/i);assert.equal(await page.locator('#counter').innerText(),'4 / 4');
 await page.click('#compare');assert.match(await page.locator('#comparison').innerText(),/Результаты совпали/);
 const download=page.waitForEvent('download');await page.click('#download');assert.equal((await download).suggestedFilename(),'delivery-result.json');await screenshot(page,'result');
 await page.click('#next');await page.click('#cargo-move');await page.click('#to-route');await stops(page,3);assert.match(await page.locator('#forecast').innerText(),/296,6/);await screenshot(page,'routes');await final(page);assert.match(await page.locator('.panel').innerText(),/Контракт выполнен/i);
 await page.click('#next');await page.click('#to-route');await stops(page,2);await final(page);assert.match(await page.locator('.panel').innerText(),/Нужен другой план/i);
 await page.click('#retry');await page.click('#back-cargo');await page.click('#cargo-move');await page.click('#to-route');await final(page);await page.click('#compare');assert.match(await page.locator('#comparison').innerText(),/Ты улучшил/);assert.match(await page.locator('.panel').innerText(),/165,8/);
 await page.click('#restart');assert.equal(await page.locator('#counter').innerText(),'0 / 4');await page.reload();await page.locator('#start').waitFor();assert.match(await page.locator('[data-contract="2"]').innerText(),/✓/);
 await page.click('#sound');assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');await page.click('#sound');
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});mobile.on('pageerror',e=>issues.push(e.message));
 await mobile.goto(base+'/game/lab.html');await mobile.locator('#start').waitFor();await mobile.tap('[data-contract="1"]');await mobile.tap('#cargo-move');await mobile.tap('#to-route');
 for(const j of [0,1])for(let id=1;id<=3;id++)await mobile.tap(`#stop-${j}-${id}`);
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await mobile.waitForTimeout(3700);await screenshot(mobile,'mobile');await mobile.tap('#dispatch');assert.equal(await mobile.locator('#pause').innerText(),'Продолжить');await mobile.tap('#finish');assert.match(await mobile.locator('.panel').innerText(),/Контракт выполнен/i);
 await mobile.tap('#restart');assert.equal(await mobile.locator('#counter').innerText(),'0 / 6');
 const blocked=await browser.newPage();await blocked.route('**/game/data/*.json',route=>route.abort());await blocked.goto(base+'/game/lab.html');await blocked.locator('#reload').waitFor();assert.match(await blocked.locator('#app').innerText(),/Не удалось/);
 assert.deepEqual(issues,[]);console.log('Prototype 0.3: three contracts, failure/retry, cargo, hot/cold search, best plan, natural delivery, pause, restart, save, export, touch, reduced motion and network error passed');
}finally{await browser.close();}
