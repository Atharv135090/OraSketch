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
    const text = message.text()
    if (text.includes('[OraSketch WebRTC')) {
      console.log(`[${tag} webrtc] ${text}`)
    }
    if (message.type() === 'error' && !text.includes('React DevTools')) {
      errors.push(`[${tag} console] ${text}`)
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
  await page.waitForFunction(
    () => {
      const button = document.querySelector('.os-command-input-row button[type="submit"]')
      return button && !button.disabled
    },
    undefined,
    { timeout: 90000 },
  )
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page.waitForTimeout(650)
}

const teacherContext = await browser.newContext({
  viewport: { width: 1600, height: 1000 },
  permissions: ['camera', 'microphone'],
})
await teacherContext.addInitScript(() => {
  window.__teacherCameraStreams = []
  if (navigator.mediaDevices?.getUserMedia) {
    const nativeGetUserMedia = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    )
    navigator.mediaDevices.getUserMedia = async (...args) => {
      const stream = await nativeGetUserMedia(...args)
      window.__teacherCameraStreams.push(stream)
      return stream
    }
  }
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
  await page.waitForFunction(
    () => document.querySelector('.os-camera-video')?.videoWidth > 2,
    undefined,
    { timeout: 20000 },
  )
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
  const modelToast = await page.locator('.os-toast').innerText().catch(() => '')
  console.log(`3D command toast: ${modelToast}`)
  check(/3D rotation updated/i.test(modelToast), '3D model commands execute locally and report status')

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
  await page
    .waitForFunction(
      () => document.querySelector('.os-share-status')?.classList.contains('live'),
      undefined,
      { timeout: 20000 },
    )
    .catch(() => {})
  await page
    .waitForFunction(
      () => document.querySelector('.os-share-camera strong')?.textContent?.includes('Camera live'),
      undefined,
      { timeout: 15000 },
    )
    .catch(() => {})
  await page.waitForTimeout(300)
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
      cameraStatus: document.querySelector('.os-share-camera strong')?.textContent || '',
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
  check(
    shareInfo.cameraStatus.includes('Camera live'),
    'share modal reports the teacher camera as live',
  )
  check(shareInfo.warnings === 0, 'no loopback warning is shown')
  await shot(page, 'share-modal')

  const viewerContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  })
  await viewerContext.addInitScript(() => {
    const NativeWebSocket = window.WebSocket
    class TrackedWebSocket extends NativeWebSocket {
      constructor(...args) {
        super(...args)
        if (String(args[0]).includes('/ws/live/')) {
          window.__liveSockets = window.__liveSockets || []
          window.__liveSockets.push(this)
        }
      }
    }
    window.WebSocket = TrackedWebSocket
    window.__viewerCameraRequests = 0
    if (navigator.mediaDevices?.getUserMedia) {
      const nativeGetUserMedia = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      )
      navigator.mediaDevices.getUserMedia = (...args) => {
        window.__viewerCameraRequests += 1
        return nativeGetUserMedia(...args)
      }
    }
  })
  const viewer = await viewerContext.newPage()
  watch(viewer, 'viewer')
  await viewer.goto(shareInfo.url, { waitUntil: 'networkidle', timeout: 90000 })
  await viewer.waitForSelector('.os-viewer-page', { timeout: 20000 })
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
    undefined,
    { timeout: 20000 },
  )
  await viewer
    .waitForSelector('.os-viewer-3d canvas', { timeout: 45000 })
    .catch(async () => {
      const dump = await viewer.evaluate(() => ({
        status: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim(),
        topic: document.querySelector('.os-viewer-topic h1')?.textContent,
        visualTitle: document.querySelector('.os-viewer-topic p')?.textContent,
        stageText: document.querySelector('.os-viewer-stage')?.innerText?.replace(/\s+/g, ' ').slice(0, 300),
        canvases: document.querySelectorAll('.os-viewer-stage canvas').length,
        empty: document.querySelectorAll('.os-viewer-empty').length,
      }))
      errors.push(`[viewer dump] ${JSON.stringify(dump)}`)
      await shot(viewer, 'viewer-missing-3d')
    })
  await viewer
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-viewer-camera-video')
        const feed = video?.closest('.os-viewer-camera-feed')
        return (
          video &&
          video.videoWidth > 2 &&
          video.videoHeight > 2 &&
          feed?.dataset.videoState === 'live'
        )
      },
      undefined,
      { timeout: 45000 },
    )
    .catch(async () => {
      const dump = await viewer.evaluate(() => ({
        hasVideo: Boolean(document.querySelector('.os-viewer-camera-video')),
        width: document.querySelector('.os-viewer-camera-video')?.videoWidth || 0,
        badge: document.querySelector('.os-viewer-camera-badge')?.textContent || '',
        status: document.querySelector('.os-viewer-status')?.textContent || '',
        placeholder: document.querySelector('.os-viewer-camera-placeholder')?.innerText || '',
      }))
      errors.push(`[viewer camera dump] ${JSON.stringify(dump)}`)
      await shot(viewer, 'viewer-missing-camera')
    })
  await viewer.waitForTimeout(800)

  const viewerInitial = await viewer.evaluate(() => {
    const canvas = document.querySelector('.os-viewer-3d canvas')
    const rect = canvas?.getBoundingClientRect()
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    return {
      topic: document.querySelector('.os-viewer-topic h1')?.textContent?.trim() || '',
      visualTitle: document.querySelector('.os-viewer-topic p')?.textContent?.trim() || '',
      statusText: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      readOnly: document.querySelector('.os-viewer-readonly')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      hasCommandInput: Boolean(document.querySelector('#os-command-input')),
      hasCameraVideo: Boolean(video) && video.videoWidth > 2,
      videoWidth: video?.videoWidth || 0,
      videoHeight: video?.videoHeight || 0,
      videoState: feed?.dataset.videoState || '',
      peerState: feed?.dataset.peerState || '',
      iceState: feed?.dataset.iceState || '',
      badgeText: document.querySelector('.os-viewer-camera-badge')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      cameraRequests: window.__viewerCameraRequests || 0,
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
  check(viewerInitial.canvasWidth > 200 && viewerInitial.canvasHeight > 150, 'viewer 3D canvas is large')
  check(viewerInitial.overflow <= 1, 'mobile viewer has no horizontal overflow')
  check(
    viewerInitial.hasCameraVideo && viewerInitial.videoWidth >= 320,
    `viewer receives the teacher camera stream (${viewerInitial.videoWidth}x${viewerInitial.videoHeight})`,
  )
  const advancingVideo = await viewer.evaluate(async () => {
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    if (!video) return null
    const before = video.currentTime
    await new Promise((resolve) => setTimeout(resolve, 800))
    return {
      before,
      after: video.currentTime,
      paused: video.paused,
      readyState: video.readyState,
      videoState: feed?.dataset.videoState || '',
      peerState: feed?.dataset.peerState || '',
      iceState: feed?.dataset.iceState || '',
    }
  })
  check(
    advancingVideo &&
      !advancingVideo.paused &&
      advancingVideo.after > advancingVideo.before,
    'student video is advancing real frames',
  )
  check(
    viewerInitial.videoState === 'live' &&
      viewerInitial.peerState === 'connected' &&
      ['connected', 'completed'].includes(viewerInitial.iceState) &&
      /live camera/i.test(viewerInitial.badgeText),
    `viewer reports a connected ICE media path (${viewerInitial.peerState}/${viewerInitial.iceState}/${viewerInitial.videoState})`,
  )
  check(
    viewerInitial.cameraRequests === 0,
    'student device never requests camera permission',
  )
  check(
    !viewerInitial.hasCommandInput && viewerInitial.teacherControls === 0,
    'viewer exposes no teacher controls',
  )
  await shot(viewer, 'viewer-3d-cube')

  // Teacher sees the viewer count.
  await page.waitForFunction(
    () => document.querySelector('.os-share-viewers')?.textContent?.match(/\d/),
    undefined,
    { timeout: 8000 },
  ).catch(() => {})
  const viewerChip = await page.locator('.os-share-viewers').textContent().catch(() => '')
  check(/\d/.test(viewerChip || ''), 'teacher modal reports connected viewers')

  // Topic sync after closing the modal (sharing stays live).
  await page.locator('.os-share-close').click()
  await page.locator('.os-title-input').fill('Smoke Updated Topic')
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-topic h1')?.textContent?.trim() === 'Smoke Updated Topic',
    undefined,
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
    undefined,
    { timeout: 12000 },
  ).catch(() => {})
  check(
    (await viewer.locator('.os-viewer-topic p').textContent())?.includes('Solar'),
    'new 3D model syncs to the viewer',
  )
  await shot(viewer, 'viewer-solar')

  // Reconnect: drop the viewer's live socket and let the hook reconnect.
  const socketsClosed = await viewer.evaluate(() => {
    const sockets = (window.__liveSockets || []).filter(
      (socket) => socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING,
    )
    for (const socket of sockets) {
      try {
        socket.close(4010, 'smoke test drop')
      } catch {
        // Ignore sockets already closing.
      }
    }
    return sockets.length
  })
  console.log(`Dropped ${socketsClosed} viewer socket(s).`)
  await viewer
    .waitForFunction(
      () => {
        const status = document.querySelector('.os-viewer-status')
        return (
          status?.classList.contains('reconnecting') ||
          document.querySelector('.os-viewer-banner')
        )
      },
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {})
  const reconnectState = await viewer.evaluate(() => ({
    status: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim(),
    banner: Boolean(document.querySelector('.os-viewer-banner')),
  }))
  console.log(`Viewer after drop: ${reconnectState.status}; banner: ${reconnectState.banner}`)
  check(
    socketsClosed > 0 && (reconnectState.banner || /reconnect/i.test(reconnectState.status || '')),
    'viewer shows a reconnecting state after the socket drops',
  )
  await viewer
    .waitForFunction(
      () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
      undefined,
      { timeout: 25000 },
    )
    .catch(() => {})
  const recovered = await viewer.evaluate(() => ({
    live: document.querySelector('.os-viewer-status')?.classList.contains('live'),
    banner: Boolean(document.querySelector('.os-viewer-banner')),
    visualTitle: document.querySelector('.os-viewer-topic p')?.textContent || '',
  }))
  check(recovered.live && !recovered.banner, 'viewer reconnects automatically after a socket drop')
  check(recovered.visualTitle.includes('Solar'), 'viewer restores latest state after reconnect')

  await viewer
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-viewer-camera-video')
        return video && video.videoWidth > 2
      },
      undefined,
      { timeout: 30000 },
    )
    .catch(() => {})
  const reconnectedCamera = await viewer.evaluate(async () => {
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    const before = video?.currentTime ?? -1
    await new Promise((resolve) => setTimeout(resolve, 600))
    return {
      hasVideo: Boolean(video),
      width: video?.videoWidth || 0,
      height: video?.videoHeight || 0,
      paused: video?.paused ?? null,
      readyState: video?.readyState ?? -1,
      before,
      after: video?.currentTime ?? -1,
      hasSrcObject: Boolean(video?.srcObject),
      tracks: video?.srcObject?.getTracks?.().map((track) => ({
        kind: track.kind,
        readyState: track.readyState,
        muted: track.muted,
      })) || [],
      badge: document.querySelector('.os-viewer-camera-badge')?.textContent || '',
      videoState: feed?.dataset.videoState || '',
      peerState: feed?.dataset.peerState || '',
      iceState: feed?.dataset.iceState || '',
      mediaState: feed?.dataset.mediaState || '',
      placeholder: document.querySelector('.os-viewer-camera-placeholder')?.innerText || '',
      waiting: document.querySelector('.os-viewer-camera-waiting')?.innerText || '',
    }
  })
  if (!(reconnectedCamera.width > 2 && /live/i.test(reconnectedCamera.badge))) {
    console.log(`Reconnected camera dump: ${JSON.stringify(reconnectedCamera)}`)
    await shot(viewer, 'viewer-reconnect-camera-missing')
  }
  check(
    reconnectedCamera.width > 2 && /live/i.test(reconnectedCamera.badge),
    'camera stream re-establishes after the viewer reconnects',
  )

  if (process.env.ORASKETCH_SMOKE_RECONNECT_ONLY === '1') {
    await browser.close()
    console.log('\n--- RECONNECT-ONLY RESULT ---')
    if (errors.length === 0) {
      console.log('Reconnect camera: all checks passed.')
      process.exit(0)
    }
    console.log(`Failures (${errors.length}):`)
    for (const error of errors.slice(0, 50)) console.log(` - ${error}`)
    process.exit(1)
  }

  // ------------------------------------------------------------------
  // Transparent SVG overlay + frame sync
  // ------------------------------------------------------------------
  await page.locator('#os-command-input').fill('Draw a square diagram')
  await page.waitForFunction(
    () => {
      const button = document.querySelector('.os-command-input-row button[type="submit"]')
      return button && !button.disabled
    },
    undefined,
    { timeout: 90000 },
  )
  await page.locator('.os-command-input-row button[type="submit"]').click()
  await page
    .waitForFunction(() => !document.querySelector('.os-command-input-row .spin'), undefined, {
      timeout: 60000,
    })
    .catch(() => errors.push('[svg] AI request never finished'))
  await page.waitForSelector('.os-camera-view .os-floating-visual.is-svg', { timeout: 60000 })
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

  await viewer.waitForSelector('.os-viewer-camera-overlay.is-framed', { timeout: 20000 })
  const viewerFrameBefore = await viewer.evaluate(() => {
    const element = document.querySelector('.os-viewer-camera-overlay.is-framed')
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
    const element = document.querySelector('.os-viewer-camera-overlay.is-framed')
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

  // Overlay visibility travels through the same shared state.
  await page.locator('.os-floating-actions button[title="Hide"]').click()
  await viewer
    .waitForFunction(
      () =>
        !document.querySelector('.os-viewer-camera-overlay') &&
        Boolean(document.querySelector('.os-viewer-overlay-note')),
      undefined,
      { timeout: 10000 },
    )
    .catch(() => {})
  const overlayHidden = await viewer.evaluate(() => ({
    overlay: Boolean(document.querySelector('.os-viewer-camera-overlay')),
    note: document.querySelector('.os-viewer-overlay-note')?.textContent || '',
  }))
  check(
    !overlayHidden.overlay && overlayHidden.note.includes('hidden'),
    'student viewer hides the diagram when the teacher hides it',
  )
  await page.locator('.os-overlay-hidden-pill').click()
  await viewer
    .waitForSelector('.os-viewer-camera-overlay.is-framed', { timeout: 10000 })
    .catch(() => {})
  check(
    Boolean(await viewer.$('.os-viewer-camera-overlay.is-framed')),
    'student viewer shows the diagram again when the teacher restores it',
  )

  const vectorQuality = await viewer.evaluate(() => {
    const svg = document.querySelector('.os-viewer-camera-overlay svg')
    if (!svg) return null
    const style = getComputedStyle(svg)
    return {
      filter: style.filter,
      shapeRendering: style.shapeRendering,
      viewBox: svg.getAttribute('viewBox') || '',
      textRendering: style.textRendering,
    }
  })
  check(
    vectorQuality &&
      vectorQuality.filter === 'none' &&
      Boolean(vectorQuality.viewBox) &&
      vectorQuality.shapeRendering.toLowerCase() === 'geometricprecision',
    'viewer keeps crisp vector SVG rendering without blur filters',
  )

  // ------------------------------------------------------------------
  // Whiteboard focus and split view on the student device
  // ------------------------------------------------------------------
  await page.getByRole('button', { name: /whiteboard focus/i }).click()
  await viewer
    .waitForFunction(
      () => document.querySelector('.os-viewer-page')?.classList.contains('is-whiteboard'),
      undefined,
      { timeout: 15000 },
    )
    .catch(() => {})
  await viewer.waitForSelector('.os-viewer-board-snapshot canvas', { timeout: 20000 }).catch(() => {})
  await viewer.waitForTimeout(1200)
  const whiteboardView = await viewer.evaluate(() => {
    const board = document.querySelector('.os-viewer-board-snapshot canvas')
    const video = document.querySelector('.os-viewer-pip video')
    return {
      layout: document.querySelector('.os-viewer-page')?.className || '',
      board: Boolean(board) && board.width > 200 && board.height > 150,
      boardWidth: board?.width || 0,
      pip: Boolean(video) && video.videoWidth > 2,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(whiteboardView.layout.includes('is-whiteboard'), 'student viewer switches to whiteboard mode')
  check(whiteboardView.board, 'student whiteboard snapshot renders from synced fabric state')
  check(whiteboardView.pip, 'teacher camera stays visible as picture-in-picture on the whiteboard')
  check(whiteboardView.overflow <= 1, 'whiteboard mode has no horizontal overflow on mobile')
  await shot(viewer, 'viewer-whiteboard')

  // Whiteboard edits must appear on the student board without refreshing.
  const boardBefore = await viewer.evaluate(
    () => document.querySelector('.os-viewer-board-snapshot canvas')?.toDataURL() || '',
  )
  const teacherBoardBefore = await page.evaluate(
    () => document.querySelector('.os-whiteboard .lower-canvas')?.toDataURL() || '',
  )
  await page.locator('.os-whiteboard button[title="Add rectangle"]').click()
  await page.waitForTimeout(700)
  const teacherBoardAfter = await page.evaluate(
    () => document.querySelector('.os-whiteboard .lower-canvas')?.toDataURL() || '',
  )
  check(
    Boolean(teacherBoardAfter) && teacherBoardAfter !== teacherBoardBefore,
    'teacher adds a whiteboard shape',
  )
  await viewer
    .waitForFunction(
      (before) =>
        (document.querySelector('.os-viewer-board-snapshot canvas')?.toDataURL() || '') !==
        before,
      boardBefore,
      { timeout: 15000 },
    )
    .catch(async () => {
      const after = await viewer.evaluate(
        () => document.querySelector('.os-viewer-board-snapshot canvas')?.toDataURL() || '',
      )
      if (after === boardBefore) errors.push('[whiteboard] student board never changed after an edit')
    })
  check(
    (await viewer.evaluate(
      () => document.querySelector('.os-viewer-board-snapshot canvas')?.toDataURL() || '',
    )) !== boardBefore,
    'whiteboard edits sync to the student viewer',
  )
  await shot(viewer, 'viewer-whiteboard-stroke')

  await page.getByRole('button', { name: /split view/i }).click()
  await viewer
    .waitForFunction(
      () => document.querySelector('.os-viewer-page')?.classList.contains('is-split'),
      undefined,
      { timeout: 15000 },
    )
    .catch(() => {})
  await viewer.waitForTimeout(1000)
  const splitView = await viewer.evaluate(() => {
    const video = document.querySelector('.os-viewer-stage-camera video')
    const board = document.querySelector('.os-viewer-stage-board canvas')
    return {
      layout: document.querySelector('.os-viewer-page')?.className || '',
      camera: Boolean(video) && video.videoWidth > 2,
      board: Boolean(board),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      cameraBox: video?.getBoundingClientRect().width || 0,
    }
  })
  check(splitView.layout.includes('is-split'), 'student viewer switches to split view')
  check(splitView.camera && splitView.board, 'split view shows both live camera and whiteboard')
  check(splitView.overflow <= 1, 'split view stacks without horizontal overflow on mobile')
  await shot(viewer, 'viewer-split')

  // ------------------------------------------------------------------
  // Multiple students: tablet + desktop viewers join the same session
  // ------------------------------------------------------------------
  const tabletContext = await browser.newContext({
    viewport: { width: 900, height: 1180 },
    hasTouch: true,
  })
  const tabletViewer = await tabletContext.newPage()
  watch(tabletViewer, 'tablet')
  await tabletViewer.goto(shareInfo.url, { waitUntil: 'networkidle', timeout: 90000 })
  await tabletViewer.waitForSelector('.os-viewer-page', { timeout: 20000 })
  await tabletViewer
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-viewer-camera-video')
        return video && video.videoWidth > 2
      },
      undefined,
      { timeout: 45000 },
    )
    .catch(() => {})
  const tabletView = await tabletViewer.evaluate(() => {
    const video = document.querySelector('.os-viewer-camera-video')
    return {
      layout: document.querySelector('.os-viewer-page')?.className || '',
      camera: Boolean(video) && video.videoWidth > 2,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(tabletView.camera, 'tablet student receives the teacher camera')
  check(tabletView.overflow <= 1, 'tablet viewer has no horizontal overflow')
  check(tabletView.layout.includes('is-split'), 'tablet viewer follows the teacher split layout')
  await shot(tabletViewer, 'viewer-tablet')

  const desktopContext = await browser.newContext({
    viewport: { width: 1366, height: 900 },
  })
  const desktopViewer = await desktopContext.newPage()
  watch(desktopViewer, 'desktop')
  await desktopViewer.goto(shareInfo.url, { waitUntil: 'networkidle', timeout: 90000 })
  await desktopViewer.waitForSelector('.os-viewer-page', { timeout: 20000 })
  await desktopViewer
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-viewer-camera-video')
        return video && video.videoWidth > 2
      },
      undefined,
      { timeout: 45000 },
    )
    .catch(() => {})
  const desktopView = await desktopViewer.evaluate(() => {
    const video = document.querySelector('.os-viewer-camera-video')
    const board = document.querySelector('.os-viewer-stage-board canvas')
    return {
      layout: document.querySelector('.os-viewer-page')?.className || '',
      camera: Boolean(video) && video.videoWidth > 2,
      board: Boolean(board),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(desktopView.camera && desktopView.board, 'desktop student gets camera and whiteboard')
  check(desktopView.overflow <= 1, 'desktop viewer has no horizontal overflow')
  await shot(desktopViewer, 'viewer-desktop')

  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page
    .waitForFunction(
      () => {
        const text = document.querySelector('.os-share-viewers')?.textContent || ''
        const count = Number(text.match(/\d+/)?.[0] || 0)
        return count >= 3
      },
      undefined,
      { timeout: 15000 },
    )
    .catch(() => {})
  const multiViewerCount = await page.locator('.os-share-viewers').textContent().catch(() => '')
  check(/\b3\b/.test(multiViewerCount || ''), 'teacher supports three simultaneous student viewers')
  await shot(page, 'share-modal-multi')
  await page.locator('.os-share-close').click()
  await desktopContext.close()
  await tabletContext.close()

  // ------------------------------------------------------------------
  // Stop sharing
  // ------------------------------------------------------------------
  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.getByRole('button', { name: /stop sharing/i }).click()
  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-empty strong')?.textContent?.includes('ended'),
    undefined,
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

  const teacherCameraState = await page.evaluate(() => {
    const streams = window.__teacherCameraStreams || []
    return {
      total: streams.length,
      stopped: streams.filter((stream) =>
        stream.getVideoTracks().every((track) => track.readyState === 'ended'),
      ).length,
      live: streams.filter((stream) =>
        stream.getVideoTracks().some((track) => track.readyState === 'live'),
      ).length,
    }
  })
  check(
    teacherCameraState.live >= 1,
    'the teacher camera preview is not stopped by ending the share',
  )
  check(
    teacherCameraState.total <= 1,
    `sharing reuses the teacher preview instead of opening a second camera (${teacherCameraState.total} stream${teacherCameraState.total === 1 ? '' : 's'})`,
  )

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
