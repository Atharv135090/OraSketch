import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const OUT = path.join(os.tmpdir(), 'orasketch-shots')
fs.mkdirSync(OUT, { recursive: true })

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ],
})

const context = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  permissions: ['camera', 'microphone'],
  acceptDownloads: true,
})
const page = await context.newPage()
const errors = []
const notes = []

page.on('console', (message) => {
  if (message.type() === 'error') {
    const text = message.text()
    if (!text.includes('Download the React DevTools')) {
      errors.push(`[console] ${text}`)
    }
  }
})
page.on('pageerror', (error) => errors.push(`[pageerror] ${error.message}`))
page.on('requestfailed', (request) => {
  const failure = request.failure()?.errorText || ''
  if (!failure.includes('ERR_ABORTED')) {
    errors.push(`[requestfailed] ${request.url()} :: ${failure}`)
  }
})

async function shot(name) {
  await page.screenshot({
    path: path.join(OUT, `${name}.png`),
    fullPage: false,
  })
}

async function visit(route, name) {
  await page.goto(`http://127.0.0.1:5173${route}`, {
    waitUntil: 'networkidle',
    timeout: 90000,
  })
  await page.waitForTimeout(900)
  await shot(name)
  notes.push(`${route} -> ${await page.title()}`)
  console.log(`VISITED ${route}`)
}

try {
  // Deterministic local storage for this run.
  await page.goto('http://127.0.0.1:5173/orasketch', {
    waitUntil: 'domcontentloaded',
    timeout: 120000,
  })
  await page.evaluate(() => localStorage.clear())

  await page.goto('http://127.0.0.1:5173/', {
    waitUntil: 'networkidle',
    timeout: 120000,
  })
  const rootUrl = page.url()
  const rootTitle = await page.title()
  console.log(`ROOT ${rootUrl} :: ${rootTitle}`)
  if (!rootUrl.endsWith('/orasketch')) {
    errors.push(`[root route] expected /orasketch, got ${rootUrl}`)
  }
  if (!rootTitle.includes('OraSketch')) {
    errors.push(`[root branding] missing OraSketch in title: ${rootTitle}`)
  }

  await visit('/orasketch', 'dashboard')
  const hero = await page.locator('.os-hero-copy h1').innerText().catch(() => '')
  console.log(`Dashboard hero: ${hero.replace(/\s+/g, ' ').trim()}`)
  const backendStatus = await page
    .locator('.os-readiness-list')
    .innerText()
    .catch(() => '')
  console.log(`Readiness: ${backendStatus.replace(/\s+/g, ' ').slice(0, 200)}`)

  await visit('/orasketch/training', 'training')
  const metricText = await page
    .locator('.os-metric-grid')
    .innerText()
    .catch(() => '')
  console.log(`Metrics: ${metricText.replace(/\s+/g, ' ').slice(0, 220)}`)
  console.log(`Confusion tables: ${await page.locator('.os-confusion-table').count()}`)

  await visit('/orasketch/session', 'live-session')
  await page.getByRole('button', { name: /start camera/i }).click().catch((error) => {
    errors.push(`[camera click] ${error.message}`)
  })
  await page.waitForTimeout(1600)
  console.log(`Camera video elements: ${await page.locator('.os-camera-video').count()}`)

  // Camera layouts: PiP then full then split.
  await page.getByRole('button', { name: /^PiP$/ }).click()
  await page.waitForTimeout(500)
  await shot('camera-pip')
  await page.getByRole('button', { name: /^Full$/ }).click()
  await page.waitForTimeout(500)
  const stageHidden = await page.locator('.os-stage-panel').isHidden()
  console.log(`Full camera hides stage: ${stageHidden}`)
  await shot('camera-full')
  await page.getByRole('button', { name: /^Split$/ }).click()
  await page.waitForTimeout(400)

  // Text command -> SVG diagram on the whiteboard.
  const commandInput = page.locator('#os-command-input')
  await commandInput.fill('Show me a square')
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page.waitForSelector('.os-understood-card', { timeout: 45000 })
  const understood = await page
    .locator('.os-understood-card')
    .innerText()
    .catch(() => '')
  console.log(`Understood: ${understood.replace(/\s+/g, ' ').slice(0, 240)}`)
  await page.waitForTimeout(1800)
  console.log(
    `Stage title: ${await page.locator('.os-stage-head h2').innerText().catch(() => '')}; ` +
      `empty overlay: ${await page.locator('.os-whiteboard-empty').count()}`,
  )
  await shot('live-session-square')

  // Overlay the current visual on the camera feed, then switch back.
  await page.getByRole('button', { name: /overlay visual/i }).click()
  await page.waitForTimeout(700)
  console.log(`Floating overlay visuals: ${await page.locator('.os-floating-visual').count()}`)
  await shot('camera-overlay')
  await page.getByRole('button', { name: /whiteboard mode/i }).click()
  await page.waitForTimeout(700)
  console.log(`After whiteboard switch, empty overlay: ${await page.locator('.os-whiteboard-empty').count()}`)

  // Image retrieval through the assistant suggestion.
  await page.getByRole('button', { name: 'Find an image of the human heart' }).click()
  await page.waitForSelector('.os-image-card', { timeout: 90000 })
  await page.locator('.os-image-grid').evaluate((element) => {
    element.scrollIntoView({ block: 'center' })
  })
  await page.waitForTimeout(2500)
  const imageCards = await page.locator('.os-image-card').count()
  const loadedImages = await page.locator('.os-image-card img').evaluateAll((images) =>
    images.filter((image) => image.complete && image.naturalWidth > 0).length,
  )
  const imageLoaded = loadedImages > 0
  console.log(`Image cards: ${imageCards}; loaded: ${loadedImages}; any loaded: ${imageLoaded}`)
  await shot('image-results')

  // Microphone start/stop through the secure proxy.
  await page.locator('.os-mic-btn').click()
  await page.waitForTimeout(2500)
  console.log(
    `Live status: ${(await page.locator('.os-live-status').innerText()).replace(/\s+/g, ' ')}`,
  )
  await shot('live-session-mic')
  await page.locator('.os-mic-btn').click().catch(() => {})

  // Save and resume the session.
  await page.getByRole('button', { name: /^Save$/ }).click()
  await page.waitForTimeout(900)
  await visit('/orasketch/sessions', 'sessions-saved')
  console.log(`Saved session cards: ${await page.locator('.os-session-card').count()}`)
  await page.getByRole('button', { name: /open session/i }).first().click()
  await page.waitForTimeout(2500)
  const resumedTitle = await page.locator('.os-stage-head h2').innerText().catch(() => '')
  const resumedEmpty = await page.locator('.os-whiteboard-empty').count()
  console.log(`Resumed session stage: ${resumedTitle}; empty overlay: ${resumedEmpty}`)
  await shot('session-resumed')

  // Standalone whiteboard + exports.
  await visit('/orasketch/whiteboard', 'whiteboard')
  await page.getByRole('button', { name: 'square', exact: true }).click()
  await page.waitForTimeout(2400)
  console.log(`Whiteboard toast: ${await page.locator('.os-toast').innerText().catch(() => '')}`)
  await shot('whiteboard-square')

  const pngPromise = page.waitForEvent('download', { timeout: 20000 })
  await page.locator('.os-whiteboard-toolbar button[title="Export PNG"]').click()
  const pngDownload = await pngPromise
  const pngPath = await pngDownload.path()
  console.log(`PNG export: ${pngDownload.suggestedFilename()} ${fs.statSync(pngPath).size} bytes`)

  const pdfPromise = page.waitForEvent('download', { timeout: 20000 })
  await page.locator('.os-whiteboard-toolbar button[title="Export PDF"]').click()
  const pdfDownload = await pdfPromise
  const pdfPath = await pdfDownload.path()
  console.log(`PDF export: ${pdfDownload.suggestedFilename()} ${fs.statSync(pdfPath).size} bytes`)

  await visit('/orasketch/settings', 'settings')
  const settingsStatus = await page
    .locator('.os-settings-status-grid')
    .innerText()
    .catch(() => '')
  console.log(`Settings: ${settingsStatus.replace(/\s+/g, ' ').slice(0, 220)}`)

  // Preference wiring: hide suggestions then check the live assistant.
  await page.locator('.os-toggle-row input').uncheck()
  await page.waitForTimeout(300)
  await visit('/orasketch/session', 'live-session-no-suggestions')
  console.log(
    `Suggestion row with preference off: ${await page.locator('.os-suggestion-row').count()}`,
  )

  await visit('/demo', 'demo')
  const demoText = await page.locator('body').innerText().catch(() => '')
  console.log(`Demo text sample: ${demoText.replace(/\s+/g, ' ').slice(0, 160)}`)
} catch (error) {
  errors.push(`[script] ${error.message}`)
  await shot('failure').catch(() => {})
} finally {
  await browser.close()
}

console.log('\n--- RESULT ---')
console.log(`Screenshots: ${OUT}`)
console.log(`Visits: ${notes.length}`)
if (errors.length === 0) {
  console.log('No console/page errors detected.')
} else {
  console.log(`Errors (${errors.length}):`)
  for (const error of errors.slice(0, 40)) console.log(` - ${error}`)
}
