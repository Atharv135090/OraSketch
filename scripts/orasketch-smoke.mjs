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

function check(condition, message) {
  const passed = Boolean(condition)
  if (!passed) errors.push(`[assert] ${message}`)
  console.log(`${passed ? 'PASS' : 'FAIL'} ${message}`)
}

async function cameraState() {
  return page.evaluate(() => {
    const video = document.querySelector('.os-camera-video')
    if (!video) return { exists: false }
    const stream = video.srcObject
    return {
      exists: true,
      streamId: stream?.id || null,
      active: Boolean(stream?.active),
      liveTracks: stream
        ? stream.getVideoTracks().filter((track) => track.readyState === 'live').length
        : 0,
      paused: video.paused,
      videoWidth: video.videoWidth,
      videoHeight: video.videoHeight,
    }
  })
}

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
  // ---------------------------------------------------------------------
  // Live session first so the headless fake camera is still fresh.
  // ---------------------------------------------------------------------
  await page.goto('http://127.0.0.1:5173/orasketch/session', {
    waitUntil: 'networkidle',
    timeout: 120000,
  })
  await page.evaluate(() => localStorage.clear())
  await page.waitForTimeout(300)
  await shot('live-session')
  notes.push(`/orasketch/session -> ${await page.title()}`)
  console.log('VISITED /orasketch/session')
  await page.getByRole('button', { name: /start camera/i }).click().catch((error) => {
    errors.push(`[camera click] ${error.message}`)
  })
  await page
    .waitForSelector('.os-camera-video', { timeout: 20000 })
    .catch(() => errors.push('[camera] video element never appeared'))
  await page
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-camera-video')
        return video && video.videoWidth > 2
      },
      { timeout: 20000 },
    )
    .catch(() => errors.push('[camera] stream never produced frames'))
  await page.waitForTimeout(500)
  console.log(`Camera video elements: ${await page.locator('.os-camera-video').count()}`)

  const initialStream = await cameraState()
  check(
    initialStream.exists && Boolean(initialStream.streamId),
    'camera stream is attached in split view',
  )
  check(initialStream.videoWidth > 2, 'camera produces video frames')
  await shot('view-split-camera')

  // Split view: camera should dominate while stage + assistant stay visible.
  const splitState = await page.evaluate(() => {
    const grid = document.querySelector('.os-live-grid')
    const camera = document.querySelector('.os-camera-panel')
    const stage = document.querySelector('.os-stage-panel')
    const assistant = document.querySelector('.os-assistant')
    const visible = (element) => {
      if (!element) return false
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        Number(style.opacity) > 0.01 &&
        rect.width > 2 &&
        rect.height > 2
      )
    }
    const cameraRect = camera?.getBoundingClientRect()
    const gridRect = grid?.getBoundingClientRect()
    return {
      ratio: cameraRect && gridRect ? cameraRect.width / gridRect.width : 0,
      cameraVisible: visible(camera),
      stageVisible: visible(stage),
      assistantVisible: visible(assistant),
    }
  })
  console.log(`Split camera width ratio: ${splitState.ratio.toFixed(3)}`)
  check(
    splitState.ratio >= 0.47 && splitState.ratio <= 0.6,
    'split view gives the camera roughly 50-55% of the workspace',
  )
  check(splitState.cameraVisible, 'split view keeps the camera visible')
  check(splitState.stageVisible, 'split view keeps the whiteboard visible')
  check(splitState.assistantVisible, 'split view keeps the AI assistant visible')
  await shot('view-split')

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
  const overlayInSplit = await page.locator('.os-camera-view .os-floating-visual').count()
  console.log(`Floating overlay visuals: ${overlayInSplit}`)
  check(overlayInSplit > 0, 'generated visual renders as a camera overlay')
  await shot('camera-overlay')
  await page.getByRole('button', { name: /whiteboard mode/i }).click()
  await page.waitForTimeout(700)
  console.log(
    `After whiteboard switch, empty overlay: ${await page.locator('.os-whiteboard-empty').count()}`,
  )

  // Camera focus: large camera, AI assistant still accessible.
  await page.getByRole('button', { name: /camera focus/i }).click()
  await page.waitForTimeout(600)
  const cameraFocusState = await page.evaluate(() => {
    const grid = document.querySelector('.os-live-grid')
    const camera = document.querySelector('.os-camera-panel')
    const stage = document.querySelector('.os-stage-panel')
    const assistant = document.querySelector('.os-assistant')
    const video = document.querySelector('.os-camera-video')
    const rect = (element) => element?.getBoundingClientRect()
    const style = (element) => (element ? getComputedStyle(element) : null)
    return {
      ratio:
        rect(camera) && rect(grid) ? rect(camera).width / rect(grid).width : 0,
      stageHidden:
        !stage ||
        style(stage)?.display === 'none' ||
        (rect(stage)?.width || 0) < 2,
      assistantVisible:
        Boolean(assistant) &&
        style(assistant)?.display !== 'none' &&
        (rect(assistant)?.width || 0) > 2,
      overlayCount: document.querySelectorAll('.os-camera-view .os-floating-visual')
        .length,
      videoElementExists: Boolean(video),
      streamId: video?.srcObject?.id || null,
    }
  })
  console.log(`Camera focus width ratio: ${cameraFocusState.ratio.toFixed(3)}`)
  check(cameraFocusState.ratio > 0.6, 'camera focus makes the camera dominant')
  check(cameraFocusState.stageHidden, 'camera focus hides the whiteboard')
  check(cameraFocusState.assistantVisible, 'camera focus keeps the AI assistant visible')
  check(cameraFocusState.overlayCount > 0, 'camera focus shows generated overlays')
  check(
    cameraFocusState.videoElementExists &&
      cameraFocusState.streamId === initialStream.streamId,
    'camera focus preserves the camera stream',
  )
  await shot('view-camera-focus')

  // Whiteboard focus: large whiteboard, camera stream preserved off-screen.
  await page.getByRole('button', { name: /whiteboard focus/i }).click()
  await page.waitForTimeout(600)
  const whiteboardFocusState = await page.evaluate(() => {
    const camera = document.querySelector('.os-camera-panel')
    const stage = document.querySelector('.os-stage-panel')
    const assistant = document.querySelector('.os-assistant')
    const video = document.querySelector('.os-camera-video')
    const style = (element) => (element ? getComputedStyle(element) : null)
    const rect = (element) => element?.getBoundingClientRect()
    const visible = (element) =>
      Boolean(element) &&
      style(element)?.display !== 'none' &&
      Number(style(element)?.opacity) > 0.01 &&
      (rect(element)?.width || 0) > 2
    return {
      cameraOpacity: Number(style(camera)?.opacity ?? 1),
      cameraWidth: rect(camera)?.width || 0,
      videoElementExists: Boolean(video),
      streamId: video?.srcObject?.id || null,
      stageVisible: visible(stage),
      assistantVisible: visible(assistant),
    }
  })
  check(whiteboardFocusState.stageVisible, 'whiteboard focus gives the stage the main area')
  check(whiteboardFocusState.assistantVisible, 'whiteboard focus keeps the AI assistant visible')
  check(
    whiteboardFocusState.cameraOpacity < 0.05 && whiteboardFocusState.cameraWidth < 8,
    'whiteboard focus visually hides the camera panel without unmounting it',
  )
  check(
    whiteboardFocusState.videoElementExists &&
      whiteboardFocusState.streamId === initialStream.streamId,
    'whiteboard focus preserves the camera stream',
  )
  await shot('view-whiteboard-focus')

  // Return to camera focus so fullscreen has a defined previous view.
  await page.getByRole('button', { name: /camera focus/i }).click()
  await page.waitForTimeout(500)

  // Fullscreen camera with floating AI panel.
  await page.getByRole('button', { name: /fullscreen camera/i }).click()
  await page.waitForTimeout(1100)
  const fullscreenState = await page.evaluate(() => {
    const grid = document.querySelector('.os-live-grid')
    const camera = document.querySelector('.os-camera-panel')
    const assistant = document.querySelector('.os-assistant')
    const dock = document.querySelector('.os-fs-dock')
    const video = document.querySelector('.os-camera-video')
    const style = (element) => (element ? getComputedStyle(element) : null)
    const rect = (element) => element?.getBoundingClientRect()
    const visible = (element) =>
      Boolean(element) &&
      style(element)?.display !== 'none' &&
      style(element)?.visibility !== 'hidden' &&
      Number(style(element)?.opacity) > 0.01 &&
      (rect(element)?.width || 0) > 2 &&
      (rect(element)?.height || 0) > 2
    return {
      hasFullscreenElement: Boolean(document.fullscreenElement),
      fullscreenIsGrid: document.fullscreenElement === grid,
      viewClass: grid?.className || '',
      cameraRatio: rect(camera) && rect(grid) ? rect(camera).width / rect(grid).width : 0,
      assistantVisible: visible(assistant),
      dockVisible: visible(dock),
      inputVisible: visible(document.querySelector('#os-command-input')),
      micVisible: visible(document.querySelector('.os-mic-btn')),
      overlayCount: document.querySelectorAll('.os-camera-view .os-floating-visual').length,
      videoElementExists: Boolean(video),
      streamId: video?.srcObject?.id || null,
    }
  })
  check(fullscreenState.hasFullscreenElement, 'browser Fullscreen API entered fullscreen')
  check(fullscreenState.fullscreenIsGrid, 'fullscreen element is the persistent live grid')
  check(
    fullscreenState.viewClass.includes('view-fullscreen'),
    'fullscreen camera view mode is active',
  )
  check(fullscreenState.cameraRatio > 0.95, 'fullscreen camera fills the workspace')
  check(
    fullscreenState.assistantVisible &&
      fullscreenState.inputVisible &&
      fullscreenState.micVisible,
    'fullscreen keeps AI voice and text controls accessible',
  )
  check(fullscreenState.dockVisible, 'fullscreen shows an obvious dock with exit control')
  check(fullscreenState.overlayCount > 0, 'fullscreen shows generated visual overlays')
  check(
    fullscreenState.videoElementExists &&
      fullscreenState.streamId === initialStream.streamId,
    'fullscreen preserves the camera stream',
  )
  await shot('view-fullscreen')

  // Send an AI command from inside fullscreen.
  const historyBefore = await page.locator('.os-history-item').count()
  await page.locator('#os-command-input').fill('Show me a circle')
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page
    .waitForFunction(
      (before) => document.querySelectorAll('.os-history-item').length > before,
      historyBefore,
      { timeout: 45000 },
    )
    .catch(() => errors.push('[fullscreen command] command history did not update'))
  await page
    .waitForFunction(
      () => !document.querySelector('.os-command-input-row .spin'),
      { timeout: 45000 },
    )
    .catch(() => errors.push('[fullscreen command] AI request never finished'))
  await page.waitForTimeout(1000)
  check(
    await page.locator('.os-understood-card').isVisible(),
    'AI text commands work inside fullscreen',
  )
  await shot('view-fullscreen-command')

  // Collapse and restore the floating AI panel.
  await page.getByRole('button', { name: /hide ai/i }).click()
  await page.waitForTimeout(400)
  check(
    !(await page.locator('.os-assistant').isVisible()),
    'fullscreen Hide AI collapses the assistant',
  )
  check(
    await page.locator('.os-fs-ai-pill').isVisible(),
    'collapsed fullscreen assistant exposes a restore pill',
  )
  await shot('view-fullscreen-ai-collapsed')
  await page.locator('.os-fs-ai-pill').click()
  await page.waitForTimeout(400)
  check(
    await page.locator('.os-assistant').isVisible(),
    'fullscreen AI assistant expands again',
  )

  // Exit fullscreen and confirm the previous view and stream survive.
  await page.locator('.os-fs-exit').click()
  await page.waitForTimeout(900)
  const afterExit = await page.evaluate(() => {
    const grid = document.querySelector('.os-live-grid')
    const stage = document.querySelector('.os-stage-panel')
    const activeButton = document.querySelector('.os-view-btn[aria-pressed="true"]')
    return {
      hasFullscreenElement: Boolean(document.fullscreenElement),
      viewClass: grid?.className || '',
      stageHidden:
        !stage ||
        getComputedStyle(stage).display === 'none' ||
        stage.getBoundingClientRect().width < 2,
      activeMode: activeButton?.textContent?.trim() || '',
    }
  })
  const afterExitStream = await cameraState()
  check(!afterExit.hasFullscreenElement, 'exit control leaves browser fullscreen')
  check(
    afterExit.viewClass.includes('view-camera') &&
      afterExit.activeMode.toLowerCase().includes('camera focus'),
    'exit returns to the previous camera focus view',
  )
  check(afterExit.stageHidden, 'camera focus layout is restored after exit')
  check(
    afterExitStream.exists && afterExitStream.streamId === initialStream.streamId,
    'camera stream is preserved after exiting fullscreen',
  )
  await shot('view-fullscreen-exited')

  // Back to split and responsive checks.
  await page.getByRole('button', { name: /split view/i }).click()
  await page.waitForTimeout(500)
  check(
    await page.locator('.os-stage-panel').isVisible(),
    'split view restores the whiteboard after fullscreen',
  )

  await page.setViewportSize({ width: 1100, height: 900 })
  await page.waitForTimeout(700)
  const responsive1100 = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    cameraVisible: document.querySelector('.os-camera-panel')?.getBoundingClientRect().width > 2,
    assistantVisible: document.querySelector('.os-assistant')?.getBoundingClientRect().width > 2,
  }))
  check(responsive1100.overflow <= 1, 'no horizontal overflow at 1100px')
  check(
    responsive1100.cameraVisible && responsive1100.assistantVisible,
    'camera and assistant stay visible at 1100px',
  )
  await shot('view-split-1100')

  await page.setViewportSize({ width: 720, height: 900 })
  await page.waitForTimeout(700)
  const responsive720 = await page.evaluate(() => {
    const modeButtons = [...document.querySelectorAll('.os-view-btn')]
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      modeButtonsInside:
        modeButtons.length === 4 &&
        modeButtons.every(
          (button) => button.getBoundingClientRect().right <= window.innerWidth + 1,
        ),
      cameraVisible: document.querySelector('.os-camera-panel')?.getBoundingClientRect().width > 2,
      assistantVisible: document.querySelector('.os-assistant')?.getBoundingClientRect().width > 2,
    }
  })
  check(responsive720.overflow <= 1, 'no horizontal overflow at 720px')
  check(responsive720.modeButtonsInside, 'all four mode buttons fit at 720px')
  check(
    responsive720.cameraVisible && responsive720.assistantVisible,
    'camera and assistant stay visible at 720px',
  )
  await shot('view-split-720')
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.waitForTimeout(600)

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

  // Root redirect + branding.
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

  // Dashboard + training metrics.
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
