import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1490, height: 1200 } })
await page.goto('file:///C:/Users/athar/AppData/Local/Temp/os-svg-preview.html', {
  waitUntil: 'load',
})
await page.waitForTimeout(400)
const path = `${process.env.TEMP}\\os-svg-preview.png`
await page.screenshot({ path, fullPage: true })
console.log(path)
await browser.close()
