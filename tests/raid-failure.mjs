import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/game/raid.html?inspect=1');
 await page.click('#sound');assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'true');await page.click('#sound');
 assert.equal(await page.locator('#pause').isVisible(),false);
 await page.click('#launch');
 await page.waitForFunction(()=>window.raidSnapshot().mode==='result',{},{timeout:130000});
 const lost=await page.evaluate(()=>window.raidSnapshot());assert.equal(lost.status,'lost');assert.equal(lost.profile.bank,0);assert.equal(lost.profile.sector,1);
 await page.click('#retry');const retry=await page.evaluate(()=>window.raidSnapshot());assert.equal(retry.status,'playing');assert.equal(retry.player.hp,100);assert.ok(retry.t<1);
 await page.keyboard.press('Escape');await page.click('#menu');await page.click('#prepare');await page.click('#supply-pivot');await page.locator('#close-plan').first().click();await page.click('#launch');assert.ok((await page.evaluate(()=>window.raidSnapshot())).charge>2);
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await mobile.goto(base+'/game/raid.html?inspect=1');await mobile.tap('#prepare');await mobile.tap('#supply-pivot');await mobile.locator('#launch').scrollIntoViewIfNeeded();await mobile.tap('#launch');assert.equal((await mobile.evaluate(()=>window.raidSnapshot())).mode,'play');await mobile.setViewportSize({width:844,height:390});assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({result:'passed',lossTime:lost.t,checks:['sound toggle','idle defeat','retry','no unearned rewards','plan survives menu','mobile preparation','landscape resize']}));
}finally{await browser.close();}
