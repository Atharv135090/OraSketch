import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1490, height: 1200 }, deviceScaleFactor: 2 })
await page.goto('file:///C:/Users/athar/AppData/Local/Temp/os-svg-preview.html', { waitUntil: 'load' })
await page.waitForTimeout(300)
const figures = page.locator('figure')
for (const [name, index] of [['square', 0], ['rectangle', 1], ['triangle', 2], ['circle', 3], ['heart', 4], ['brain', 5], ['solar', 6], ['graph', 7], ['flowchart', 10]]) {
  await figures.nth(index).screenshot({ path: `${process.env.TEMP}\\card-${name}.png` })
}
console.log('done')
await browser.close()
