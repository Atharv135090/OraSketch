import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = `${process.env.TEMP}\\os-3d-shots`
fs.mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const errors = []

for (const model of ['heart', 'brain', 'solar']) {
  for (const [name, viewport, dpr] of [
    ['desktop', { width: 900, height: 720 }, 1.5],
    ['mobile', { width: 390, height: 520 }, 2],
  ]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: dpr })
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${model}/${name}: ${message.text()}`)
    })
    page.on('pageerror', (error) => errors.push(`${model}/${name}: ${error.message}`))
    page.on('response', (response) => {
      if (response.status() >= 400) {
        errors.push(`${model}/${name}: HTTP ${response.status()} ${response.url()}`)
      }
    })
    await page.goto(`http://127.0.0.1:5174/visual-test.html?model=${model}`, {
      waitUntil: 'networkidle',
      timeout: 90000,
    })
    await page.waitForTimeout(model === 'brain' ? 4500 : 3000)
    const path = `${outDir}\\${model}-${name}.png`
    await page.screenshot({ path })
    console.log(path)
    await page.close()
  }
}

console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'NO CONSOLE ERRORS')
await browser.close()
