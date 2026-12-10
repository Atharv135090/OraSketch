import { chromium } from 'playwright-core'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TEACHER = 'http://127.0.0.1:5173'

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required',
  ],
})

function watch(page, tag) {
  page.on('console', (message) => {
    const text = message.text()
    if (text.includes('[OraSketch WebRTC')) {
      console.log(`[${tag}] ${text}`)
    }
  })
}

try {
  const teacherContext = await browser.newContext({
    viewport: { width: 1500, height: 980 },
    permissions: ['camera'],
  })
  await teacherContext.addInitScript(() => {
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
  })
  const page = await teacherContext.newPage()
  watch(page, 'teacher')
  await page.goto(`${TEACHER}/orasketch/session`, { waitUntil: 'networkidle', timeout: 90000 })
  await page.getByRole('button', { name: /start camera/i }).click()
  await page.waitForFunction(
    () => document.querySelector('.os-camera-video')?.videoWidth > 2,
    undefined,
    { timeout: 20000 },
  )
  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.waitForFunction(
    () => document.querySelector('.os-share-link input')?.value?.includes('/view/'),
    undefined,
    { timeout: 30000 },
  )
  const shareUrl = await page.locator('.os-share-link input').inputValue()
  console.log('share:', shareUrl)
  await page.locator('.os-share-close').click()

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
  })
  const viewer = await viewerContext.newPage()
  watch(viewer, 'viewer')
  await viewer.goto(shareUrl, { waitUntil: 'networkidle', timeout: 90000 })
  await viewer.waitForFunction(
    () => {
      const video = document.querySelector('.os-viewer-camera-video')
      return video && video.videoWidth > 2
    },
    undefined,
    { timeout: 60000 },
  )
  console.log('initial camera live')

  const closed = await viewer.evaluate(() => {
    const sockets = (window.__liveSockets || []).filter(
      (socket) => socket.readyState === WebSocket.OPEN,
    )
    for (const socket of sockets) socket.close(4010, 'debug drop')
    return sockets.length
  })
  console.log('dropped', closed)

  await viewer.waitForFunction(
    () => document.querySelector('.os-viewer-status')?.classList.contains('live'),
    undefined,
    { timeout: 30000 },
  ).catch(() => console.log('viewer never returned to live status'))

  await viewer.waitForTimeout(15000)

  const dump = await viewer.evaluate(() => {
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    return {
      status: document.querySelector('.os-viewer-status')?.textContent?.replace(/\s+/g, ' ').trim(),
      hasVideo: Boolean(video),
      width: video?.videoWidth || 0,
      paused: video?.paused,
      srcObject: Boolean(video?.srcObject),
      mediaState: feed?.dataset.mediaState,
      peerState: feed?.dataset.peerState,
      iceState: feed?.dataset.iceState,
      videoState: feed?.dataset.videoState,
      badge: document.querySelector('.os-viewer-camera-badge')?.textContent?.trim(),
      placeholder: document.querySelector('.os-viewer-camera-placeholder')?.innerText?.replace(/\s+/g, ' ').trim(),
      waiting: document.querySelector('.os-viewer-camera-waiting')?.innerText?.replace(/\s+/g, ' ').trim(),
      sockets: (window.__liveSockets || []).map((socket) => socket.readyState),
    }
  })
  console.log('viewer dump:', JSON.stringify(dump, null, 2))

  const teacherDump = await page.evaluate(() => ({
    viewerText: document.querySelector('.os-share-viewers')?.textContent,
    cameraLive: document.querySelector('.os-status-chip.live')?.textContent,
  }))
  console.log('teacher dump:', JSON.stringify(teacherDump))
} finally {
  await browser.close()
}
