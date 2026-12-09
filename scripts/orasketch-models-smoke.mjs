import { chromium } from 'playwright-core'

const BASE = 'http://127.0.0.1:5173'
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const models = ['heart', 'brain', 'solar', 'cube']

const created = await fetch(`${BASE}/api/orasketch/share/sessions`, { method: 'POST' }).then((r) =>
  r.json(),
)
const teacher = new WebSocket(
  `ws://127.0.0.1:5173/ws/live/${created.token}?role=teacher&key=${encodeURIComponent(created.teacher_key)}`,
)
await new Promise((resolve) => teacher.addEventListener('open', resolve, { once: true }))
await new Promise((resolve) => setTimeout(resolve, 300))

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const context = await browser.newContext({ viewport: { width: 900, height: 700 } })
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})
await page.goto(`${BASE}/orasketch/view/${created.token}`, { waitUntil: 'networkidle', timeout: 60000 })
await page.waitForFunction(
  () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
  undefined,
  { timeout: 20000 },
)

for (const model of models) {
  const state = {
    version: 1,
    topic: `${model} check`,
    displayMode: 'CAMERA_OVERLAY',
    visual: { id: `model-${model}`, type: '3d', title: `3D ${model}`, model, labels: [] },
    overlay: { frame: null, hidden: false },
    model: { autoRotate: model === 'solar', lightIntensity: 1.1, rotation: [0, 0, 0] },
    updatedAt: Date.now(),
  }
  teacher.send(JSON.stringify({ type: 'state', state }))
  await page.waitForFunction(
    (expected) =>
      document.querySelector('.os-viewer-topic p')?.textContent?.toLowerCase().includes(expected) &&
      document.querySelectorAll('.os-viewer-3d canvas').length === 1,
    model,
    { timeout: 15000 },
  )
  await page.waitForTimeout(900)
  const info = await page.evaluate(() => {
    const canvas = document.querySelector('.os-viewer-3d canvas')
    const rect = canvas?.getBoundingClientRect()
    return { width: rect?.width || 0, height: rect?.height || 0 }
  })
  const ok = info.width > 200 && info.height > 150
  console.log(`${ok ? 'PASS' : 'FAIL'} ${model}: canvas ${Math.round(info.width)}x${Math.round(info.height)}`)
  if (!ok) errors.push(`${model} canvas too small`)
}
console.log(`Errors: ${errors.length}`)
for (const error of errors.slice(0, 10)) console.log(` - ${error}`)
await browser.close()
teacher.close()
process.exitCode = errors.length ? 1 : 0
