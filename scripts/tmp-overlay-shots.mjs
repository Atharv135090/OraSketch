import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1080, height: 1000 }, deviceScaleFactor: 2 })
await page.goto('file:///C:/Users/athar/AppData/Local/Temp/os-overlay-preview.html', { waitUntil: 'load' })
await page.waitForTimeout(300)
await page.screenshot({ path: `${process.env.TEMP}\\os-overlay-preview.png`, fullPage: true })
console.log('done')
await browser.close()
