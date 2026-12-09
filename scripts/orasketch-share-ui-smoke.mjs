// Browser smoke test for 3D overlays, transparent SVG, QR sharing and the
// read-only mobile viewer. Requires backend on :8000 and Vite on :5173.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TEACHER = 'http://127.0.0.1:5173'
const OUT = path.join(os.tmpdir(), 'orasketch-share-shots')
fs.mkdirSync(OUT, { recursive: true })

const errors = []
function check(condition, message) {
  const passed = Boolean(condition)
  if (!passed) errors.push(message)
  console.log(`${passed ? 'PASS' : 'FAIL'} ${message}`)
}

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
  ],
})

function watch(page, tag) {
  page.on('console', (message) => {
    if (message.type() === 'error') {
      const text = message.text()
      if (!text.includes('React DevTools')) errors.push(`[${tag} console] ${text}`)
    }
  })
  page.on('pageerror', (error) => errors.push(`[${tag} pageerror] ${error.message}`))
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText || ''
    if (!failure.includes('ERR_ABORTED') && !failure.includes('net::ERR_INTERNET_DISCONNECTED')) {
      errors.push(`[${tag} requestfailed] ${request.url()} :: ${failure}`)
    }
  })
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) })
}

async function sendCommand(page, text) {
  await page.locator('#os-command-input').fill(text)
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page.waitForTimeout(650)
}

const teacherContext = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  permissions: ['camera', 'microphone'],
})
const page = await teacherContext.newPage()
watch(page, 'teacher')

try {
  // ------------------------------------------------------------------
  // Teacher setup
  // ------------------------------------------------------------------
  await page.goto(`${TEACHER}/orasketch/session`, { waitUntil: 'networkidle', timeout: 90000 })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle', timeout: 90000 })
  await page.locator('.os-title-input').fill('Smoke 3D Lesson')
  await page.getByRole('button', { name: /start camera/i }).click()
  await page.waitForSelector('.os-camera-video', { timeout: 20000 })
  await page.waitForFunction(() => document.querySelector('.os-camera-video')?.videoWidth > 2, {
    timeout: 20000,
  })
  console.log('Camera started for overlay tests.')

  // ------------------------------------------------------------------
  // 3D visual via local command
  // ------------------------------------------------------------------
  await sendCommand(page, 'Show me an interactive 3D heart')
  await page.waitForSelector('.os-camera-view .os-floating-visual.is-3d', { timeout: 30000 })
  await page.waitForSelector('.os-camera-view .os-floating-visual.is-3d canvas', { timeout: 30000 })
  await page.waitForTimeout(1500)

  const threeD = await page.evaluate(() => {
    const overlay = document.querySelector('.os-camera-view .os-floating-visual.is-3d')
    const body = overlay?.querySelector('.os-floating-body')
    const canvas = overlay?.querySelector('canvas')
    const toolbar = overlay?.querySelector('.os-3d-toolbar')
    const rect = canvas?.getBoundingClientRect()
    const style = (element) => (element ? getComputedStyle(element) : null)
    return {
      overlayCount: document.querySelectorAll('.os-camera-view .os-floating-visual').length,
      bodyBackground: style(body)?.backgroundColor || '',
      overlayBackground: style(overlay)?.backgroundColor || '',
      canvasWidth: rect?.width || 0,
      canvasHeight: rect?.height || 0,
      toolbarButtons: toolbar ? toolbar.querySelectorAll('button').length : 0,
      toolbarLabels: toolbar
        ? [...toolbar.querySelectorAll('button')].map((button) =>
            button.getAttribute('aria-label'),
          )
        : [],
      title: overlay?.querySelector('.os-floating-title')?.textContent || '',
      resizeHandle: Boolean(overlay?.querySelector('.os-floating-resize')),
      hasDragHeader: Boolean(overlay?.querySelector('.os-floating-head')),
    }
  })
  check(threeD.overlayCount === 1, '3D command renders one overlay visual')
  check(threeD.title.includes('3D'), `overlay title identifies the 3D model (${threeD.title})`)
  check(threeD.canvasWidth > 120 && threeD.canvasHeight > 90, 'WebGL canvas is rendered at size')
  check(
    threeD.bodyBackground === 'rgba(0, 0, 0, 0)' && threeD.overlayBackground === 'rgba(0, 0, 0, 0)',
    '3D overlay has a transparent background',
  )
  check(threeD.toolbarButtons === 3, '3D toolbar exposes reset, rotate, and lighting controls')
  check(
    threeD.toolbarLabels.some((label) => /reset/i.test(label || '')) &&
      threeD.toolbarLabels.some((label) => /rotat/i.test(label || '')),
    '3D toolbar buttons are labelled',
  )
  check(threeD.resizeHandle && threeD.hasDragHeader, '3D overlay keeps drag and resize affordances')
  await shot(page, '3d-heart-overlay')

  // Drag the overlay.
  const headBox = await page.locator('.os-floating-head').boundingBox()
  const beforeDrag = await page
    .locator('.os-camera-view .os-floating-visual')
    .evaluate((element) => ({ left: element.style.left, top: element.style.top }))
  await page.mouse.move(headBox.x + 40, headBox.y + 10)
  await page.mouse.down()
  await page.mouse.move(headBox.x + 140, headBox.y + 70, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const afterDrag = await page
    .locator('.os-camera-view .os-floating-visual')
    .evaluate((element) => ({ left: element.style.left, top: element.style.top }))
  check(
    parseFloat(afterDrag.left) > parseFloat(beforeDrag.left) + 40 &&
      parseFloat(afterDrag.top) > parseFloat(beforeDrag.top) + 10,
    'overlay can be dragged around the camera',
  )

  // Resize via the corner handle.
  const beforeResizeWidth = await page
    .locator('.os-camera-view .os-floating-visual')
    .evaluate((element) => element.getBoundingClientRect().width)
  const resizeBox = await page.locator('.os-floating-resize').boundingBox()
  await page.mouse.move(resizeBox.x + 6, resizeBox.y + 6)
  await page.mouse.down()
  await page.mouse.move(resizeBox.x + 86, resizeBox.y + 66, { steps: 12 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const afterResizeWidth = await page
    .locator('.os-camera-view .os-floating-visual')
    .evaluate((element) => element.getBoundingClientRect().width)
  check(afterResizeWidth > beforeResizeWidth + 20, 'overlay can be resized from the corner handle')

  // Rotate, hide and show from the floating toolbar.
  await page.locator('.os-floating-actions button[title="Rotate visual frame"]').click()
  await page.waitForTimeout(250)
  check(
    (await page
      .locator('.os-camera-view .os-floating-visual')
      .evaluate((element) => element.style.transform)).includes('90deg'),
    'rotate control turns the overlay frame',
  )
  await page.locator('.os-floating-actions button[title="Hide"]').click()
  await page.waitForSelector('.os-overlay-hidden-pill', { timeout: 3000 })
  check(true, 'hide control collapses the overlay behind restore pill')
  await page.locator('.os-overlay-hidden-pill').click()
  await page.waitForTimeout(600)
  check(
    (await page.locator('.os-camera-view .os-floating-visual').count()) === 1,
    'show pill restores the overlay',
  )

  // Interactive canvas drag (rotates the model) and toolbar controls.
  const canvasBox = await page.locator('.os-floating-visual canvas').boundingBox()
  await page.mouse.move(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2)
  await page.mouse.down()
  await page.mouse.move(canvasBox.x + canvasBox.width / 2 + 70, canvasBox.y + canvasBox.height / 2 + 30, {
    steps: 10,
  })
  await page.mouse.up()
  await page.locator('.os-3d-toolbar button[aria-label="Pause rotation"], .os-3d-toolbar button[aria-label="Auto-rotate model"]').first().click()
  await page.locator('.os-3d-toolbar button[aria-label="Reset 3D view"]').click()
  await page.waitForTimeout(400)
  check(
    (await page.locator('.os-toast').count()) === 0 ||
      !(await page.locator('.os-toast').innerText().catch(() => '')).toLowerCase().includes('error'),
    '3D canvas drag and toolbar controls run without errors',
  )

  // ------------------------------------------------------------------
  // Local overlay commands
  // ------------------------------------------------------------------
  const frameValue = () =>
    page
      .locator('.os-camera-view .os-floating-visual')
      .evaluate((element) => ({
        left: parseFloat(element.style.left) || 0,
        top: parseFloat(element.style.top) || 0,
        width: parseFloat(element.style.width) || 0,
        height: parseFloat(element.style.height) || 0,
        transform: element.style.transform,
      }))

  const beforeMove = await frameValue()
  await sendCommand(page, 'Move it right')
  const afterMove = await frameValue()
  check(afterMove.left > beforeMove.left + 20, 'voice-style command "move it right" moves the overlay')
  await shot(page, 'overlay-moved')

  const beforeScale = await frameValue()
  await sendCommand(page, 'Make it bigger')
  const afterScale = await frameValue()
  check(afterScale.width > beforeScale.width + 10, 'command "make it bigger" resizes the overlay')

  await sendCommand(page, 'Hide the visual')
  await page.waitForSelector('.os-overlay-hidden-pill', { timeout: 3000 })
  check(true, 'command "hide the visual" hides the overlay')
  await sendCommand(page, 'Show the visual')
  await page.waitForTimeout(600)
  check(
    (await page.locator('.os-camera-view .os-floating-visual').count()) === 1,
    'command "show the visual" restores the overlay',
  )

  await sendCommand(page, 'Reset the visual')
  const afterReset = await frameValue()
  check(
    afterReset.left <= 20 && afterReset.transform.includes('0deg'),
    'command "reset the visual" restores position and rotation',
  )

  await sendCommand(page, 'Rotate the model')
  await sendCommand(page, 'Zoom in')
  await sendCommand(page, 'Reset model')
  await sendCommand(page, 'Stop rotating')
  check(
    (await page.locator('.os-toast').innerText().catch(() => '')).length > 0,
    '3D model commands report status',
  )

  await sendCommand(page, 'Remove the visual')
  await page.waitForTimeout(800)
  check(
    (await page.locator('.os-camera-view .os-floating-visual').count()) === 0,
    'command "remove the visual" clears the overlay',
  )
  await shot(page, 'overlay-removed')

  // ------------------------------------------------------------------
  // Share QR + mobile viewer
  // ------------------------------------------------------------------
  await sendCommand(page, 'Show me an interactive 3D cube')
  await page.waitForSelector('.os-camera-view .os-floating-visual.is-3d', { timeout: 20000 })

  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.waitForSelector('.os-qr-card img', { timeout: 20000 })
  const shareInfo = await page.evaluate(() => {
    const img = document.querySelector('.os-qr-card img')
    const link = document.querySelector('.os-share-link input')
    const status = document.querySelector('.os-share-status')
    return {
      qrSrc: img?.src?.slice(0, 32) || '',
      qrWidth: img?.naturalWidth || 0,
      url: link?.value || '',
      statusText: status?.innerText?.replace(/\s+/g, ' ').trim() || '',
      statusLive: status?.classList.contains('live') || false,
      warnings: document.querySelectorAll('.os-share-modal .os-inline-alert').length,
      viewers: document.querySelector('.os-share-viewers')?.textContent || '',
    }
  })
  console.log(`Share URL: ${shareInfo.url}`)
  console.log(`Share status: ${shareInfo.statusText}; viewers: ${shareInfo.viewers}`)
  check(shareInfo.qrSrc.startsWith('data:image'), 'share modal renders a QR image')
  check(shareInfo.qrWidth > 80, 'QR image has real pixel dimensions')
  check(
    shareInfo.url.includes('/orasketch/view/') &&
      !shareInfo.url.includes('127.0.0.1') &&
      !shareInfo.url.includes('localhost'),
    'share URL points at the LAN address, not loopback',
  )
  check(shareInfo.statusLive, 'teacher share socket reports live')
  check(shareInfo.warnings === 0, 'no loopback warning is shown')
  await shot(page, 'share-modal')

  const viewerContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  const viewer = await viewerContext.newPage()
  watch(viewer, 'viewer')
  await viewer.goto(shareInfo.url, { waitUntil: 'networkidle', timeout: 90000 })
  await viewer.waitForSelector('.os-viewer-page', { timeout: 20000 })
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
    { timeout: 20000 },
  )
  await viewer.waitForSelector('.os-viewer-3d canvas', { timeout: 30000 })
  await viewer.waitForTimeout(1200)

  const viewerInitial = await viewer.evaluate(() => {
    const canvas = document.querySelector('.os-viewer-3d canvas')
    const rect = canvas?.getBoundingClientRect()
    return {
      topic: document.querySelector('.os-viewer-topic h1')?.textContent?.trim() || '',
      visualTitle: document.querySelector('.os-viewer-topic p')?.textContent?.trim() || '',
      statusText: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      readOnly: document.querySelector('.os-viewer-readonly')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      hasCommandInput: Boolean(document.querySelector('#os-command-input')),
      hasCameraVideo: Boolean(document.querySelector('.os-camera-video')),
      canvasWidth: rect?.width || 0,
      canvasHeight: rect?.height || 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      teacherControls: document.querySelectorAll('.os-view-btn, .os-mic-btn, .os-share-action').length,
    }
  })
  check(viewerInitial.topic === 'Smoke 3D Lesson', 'viewer shows the synced session topic')
  check(viewerInitial.visualTitle.includes('3D Cube'), 'viewer shows the synced 3D visual')
  check(viewerInitial.statusText.toLowerCase().includes('live'), 'viewer reports a live connection')
  check(viewerInitial.readOnly.toLowerCase().includes('read-only'), 'viewer is labelled read-only')
  check(
    !viewerInitial.hasCommandInput && !viewerInitial.hasCameraVideo && viewerInitial.teacherControls === 0,
    'viewer exposes no teacher controls or camera',
  )
  check(viewerInitial.canvasWidth > 200 && viewerInitial.canvasHeight > 150, 'viewer 3D canvas is large')
  check(viewerInitial.overflow <= 1, 'mobile viewer has no horizontal overflow')
  await shot(viewer, 'viewer-3d-cube')

  // Teacher sees the viewer count.
  await page.waitForFunction(
    () => document.querySelector('.os-share-viewers')?.textContent?.match(/\d/),
    { timeout: 8000 },
  ).catch(() => {})
  const viewerChip = await page.locator('.os-share-viewers').textContent().catch(() => '')
  check(/\d/.test(viewerChip || ''), 'teacher modal reports connected viewers')

  // Topic sync after closing the modal (sharing stays live).
  await page.locator('.os-share-close').click()
  await page.locator('.os-title-input').fill('Smoke Updated Topic')
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-topic h1')?.textContent?.trim() === 'Smoke Updated Topic',
    { timeout: 10000 },
  ).catch(() => {})
  check(
    (await viewer.locator('.os-viewer-topic h1').textContent())?.trim() === 'Smoke Updated Topic',
    'topic edits sync to the mobile viewer while sharing continues',
  )

  // Change 3D model and verify the viewer follows.
  await sendCommand(page, 'Show me an interactive 3D solar system')
  await page.waitForTimeout(1200)
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-topic p')?.textContent?.includes('Solar'),
    { timeout: 12000 },
  ).catch(() => {})
  check(
    (await viewer.locator('.os-viewer-topic p').textContent())?.includes('Solar'),
    'new 3D model syncs to the viewer',
  )
  await shot(viewer, 'viewer-solar')

  // Reconnect: take the viewer offline, then restore.
  await viewerContext.setOffline(true)
  await viewer.waitForTimeout(5000)
  const offlineStatus = await viewer
    .locator('.os-viewer-status')
    .textContent()
    .catch(() => '')
  console.log(`Viewer status while offline: ${offlineStatus?.replace(/\s+/g, ' ').trim()}`)
  await viewerContext.setOffline(false)
  await viewer
    .waitForFunction(
      () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
      { timeout: 25000 },
    )
    .catch(() => {})
  const recovered = await viewer.evaluate(() => ({
    live: document.querySelector('.os-viewer-status')?.classList.contains('live'),
    banner: Boolean(document.querySelector('.os-viewer-banner')),
    visualTitle: document.querySelector('.os-viewer-topic p')?.textContent || '',
  }))
  check(recovered.live, 'viewer reconnects automatically after a network drop')
  check(recovered.visualTitle.includes('Solar'), 'viewer restores latest state after reconnect')

  // ------------------------------------------------------------------
  // Transparent SVG overlay + frame sync
  // ------------------------------------------------------------------
  const historyBefore = await page.locator('.os-history-item').count()
  await page.locator('#os-command-input').fill('Show me a square')
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page
    .waitForFunction(
      (before) => document.querySelectorAll('.os-history-item').length > before,
      historyBefore,
      { timeout: 45000 },
    )
    .catch(() => errors.push('[svg] command history did not update'))
  await page
    .waitForFunction(() => !document.querySelector('.os-command-input-row .spin'), {
      timeout: 45000,
    })
    .catch(() => errors.push('[svg] AI request never finished'))
  await page.waitForSelector('.os-camera-view .os-floating-visual.is-svg', { timeout: 30000 })
  await page.waitForTimeout(700)

  const svgOverlay = await page.evaluate(() => {
    const overlay = document.querySelector('.os-camera-view .os-floating-visual.is-svg')
    const body = overlay?.querySelector('.os-floating-body')
    const svg = overlay?.querySelector('.os-floating-svg svg')
    const whiteRects = svg
      ? [...svg.querySelectorAll('rect')].filter((rect) => {
          const fill = (rect.getAttribute('fill') || '').toLowerCase()
          return fill === '#fff' || fill === '#ffffff' || fill === 'white'
        }).length
      : -1
    return {
      exists: Boolean(overlay),
      bodyBackground: body ? getComputedStyle(body).backgroundColor : '',
      hasSvg: Boolean(svg),
      viewBox: svg?.getAttribute('viewBox') || '',
      svgBackground: svg ? getComputedStyle(svg).backgroundColor : '',
      whiteBackgroundRects: whiteRects,
      title: overlay?.querySelector('.os-floating-title')?.textContent || '',
    }
  })
  check(svgOverlay.exists && svgOverlay.hasSvg, 'SVG diagram renders as a camera overlay')
  check(
    svgOverlay.bodyBackground === 'rgba(0, 0, 0, 0)' &&
      svgOverlay.svgBackground === 'rgba(0, 0, 0, 0)' &&
      svgOverlay.whiteBackgroundRects === 0,
    'SVG overlay has no white card background',
  )
  await shot(page, 'svg-transparent-overlay')

  await viewer.waitForSelector('.os-viewer-visual.is-framed', { timeout: 20000 })
  const viewerFrameBefore = await viewer.evaluate(() => {
    const element = document.querySelector('.os-viewer-visual.is-framed')
    return element
      ? { left: element.style.left, top: element.style.top, width: element.style.width }
      : null
  })

  const svgHead = await page.locator('.os-floating-head').boundingBox()
  await page.mouse.move(svgHead.x + 40, svgHead.y + 10)
  await page.mouse.down()
  await page.mouse.move(svgHead.x + 170, svgHead.y + 80, { steps: 14 })
  await page.mouse.up()
  await page.waitForTimeout(900)
  await viewer.waitForTimeout(900)
  const viewerFrameAfter = await viewer.evaluate(() => {
    const element = document.querySelector('.os-viewer-visual.is-framed')
    return element
      ? { left: element.style.left, top: element.style.top, width: element.style.width }
      : null
  })
  check(
    viewerFrameBefore &&
      viewerFrameAfter &&
      (viewerFrameAfter.left !== viewerFrameBefore.left ||
        viewerFrameAfter.top !== viewerFrameBefore.top),
    'overlay frame changes sync to the mobile viewer',
  )
  await shot(viewer, 'viewer-svg-framed')

  // ------------------------------------------------------------------
  // Stop sharing
  // ------------------------------------------------------------------
  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.getByRole('button', { name: /stop sharing/i }).click()
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-empty strong')?.textContent?.includes('ended'),
    { timeout: 15000 },
  ).catch(() => {})
  const ended = await viewer.evaluate(() => ({
    endedText: document.querySelector('.os-viewer-empty strong')?.textContent || '',
    status: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim() || '',
  }))
  check(
    ended.endedText.toLowerCase().includes('ended') || ended.status.toLowerCase().includes('ended'),
    'stopping the share ends the viewer session',
  )
  await shot(viewer, 'viewer-ended')

  await viewerContext.close()
} catch (error) {
  errors.push(`script: ${error.message}`)
  await shot(page, 'failure').catch(() => {})
} finally {
  await browser.close()
}

console.log('\n--- RESULT ---')
console.log(`Screenshots: ${OUT}`)
if (errors.length === 0) {
  console.log('3D overlay + share UI: all checks passed.')
} else {
  console.log(`Failures (${errors.length}):`)
  for (const error of errors.slice(0, 50)) console.log(` - ${error}`)
  process.exitCode = 1
}
