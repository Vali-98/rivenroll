import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('http://127.0.0.1:5173')
  const input = page.getByRole('spinbutton', {name:'positive Multishot value',exact:true})
  await input.fill('101.3')
  await input.blur()
  assert.equal(await input.inputValue(),'101.30')
  const row = input.locator('xpath=../..')
  assert.match(await row.innerText(),/50.25%/)
  assert.match(await row.innerText(),/91.13%.*111.38%/s)
  await page.getByRole('button',{name:'Pin Multishot',exact:true}).first().click()
  await page.reload()
  assert.equal(await page.getByRole('button',{name:'Unpin Multishot',exact:true}).first().getAttribute('aria-pressed'),'true')
  for (const name of ['Shotgun','Pistol','Archgun','Melee','Rifle']) {
    await page.getByRole('button',{name,exact:true}).click()
    assert.ok(await page.getByRole('spinbutton').count() > 0)
  }
  await page.getByRole('button',{name:'0',exact:true}).click()
  assert.equal(await page.getByRole('region',{name:'Negative stats',exact:true}).count(),0)
  await page.getByRole('button',{name:'1',exact:true}).click()
  await page.setViewportSize({width:390,height:844})
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false)
  assert.equal(await page.locator('.brand img').evaluate(img => img.complete && img.naturalWidth > 0),true)
  await page.screenshot({path:'ui-mobile.png',fullPage:true})
  await page.setViewportSize({width:1280,height:1000})
  await page.screenshot({path:'ui-desktop.png',fullPage:true})
  assert.deepEqual(errors,[])
  console.log('UI checks passed: grading, rounding, pins, categories, negatives, icon, mobile overflow, and browser errors.')
} finally { await browser.close() }
