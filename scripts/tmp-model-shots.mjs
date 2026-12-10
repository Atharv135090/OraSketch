import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = `${process.env.TEMP}\\os-model-shots`
fs.mkdirSync(outDir, { recursive: true })

const models = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 720, height: 720 } })

for (const model of models) {
  for (const angle of [0.45, 2.4, 4.3]) {
    await page.goto(
      `http://127.0.0.1:5173/model-preview.html?model=${encodeURIComponent(model)}&angle=${angle}`,
      { waitUntil: 'load' },
    )
    await page.waitForFunction(() => window.__ready || window.__error, null, {
      timeout: 60000,
    })
    const error = await page.evaluate(() => window.__error)
    if (error) {
      console.log('ERROR', model, error)
      continue
    }
    await page.waitForTimeout(700)
    const path = `${outDir}\\${model.replace(/\.glb$/, '')}-${angle}.png`
    await page.screenshot({ path })
    console.log(path)
  }
}
await browser.close()
