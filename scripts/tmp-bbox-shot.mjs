import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
await page.goto('file:///C:/Users/athar/AppData/Local/Temp/os-bbox.html', { waitUntil: 'load' })
await page.waitForTimeout(500)
const boxes = await page.evaluate(() => {
  const out = []
  document.querySelectorAll('.item').forEach((item) => {
    const svg = item.querySelector('svg')
    const box = svg.getBBox()
    out.push({
      kind: item.dataset.kind,
      topic: item.dataset.topic,
      x: Math.round(box.x),
      y: Math.round(box.y),
      w: Math.round(box.width),
      h: Math.round(box.height),
    })
  })
  return out
})
for (const b of boxes) {
  const m = 10
  console.log(`${b.kind.padEnd(14)} topic=${b.topic.slice(0, 28).padEnd(30)} viewBox="${b.x - m} ${b.y - m} ${b.w + m * 2} ${b.h + m * 2}"`)
}
await browser.close()
