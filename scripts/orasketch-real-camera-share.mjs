// Focused real-webcam test. Requires a camera, the backend on :8000, and Vite
// on :5173. The teacher loads loopback while the viewer uses the LAN URL, so
// this exercises the same ICE path a phone uses. Run:
//   node scripts\orasketch-real-camera-share.mjs
import { chromium } from 'playwright-core'
import path from 'node:path'
import os from 'node:os'

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TEACHER = 'http://127.0.0.1:5173'
const OUT = path.join(os.tmpdir(), 'orasketch-real-camera-shots')

const errors = []
function check(condition, message) {
  const passed = Boolean(condition)
  if (!passed) errors.push(message)
  console.log(`${passed ? 'PASS' : 'FAIL'} ${message}`)
}

const browser = await chromium.launch({
  executablePath: EDGE,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required'],
})

function watch(page, tag) {
  page.on('console', async (message) => {
    const text = message.text()
    if (text.includes('[OraSketch WebRTC')) {
      let detail = ''
      try {
        const values = await Promise.all(
          message.args().slice(1).map((arg) => arg.jsonValue()),
        )
        detail = values.map((value) => JSON.stringify(value)).join(' ')
      } catch {
        detail = ''
      }
      console.log(`[${tag}] ${text} ${detail}`.trim())
    }
    if (message.type() === 'error' && !text.includes('React DevTools')) {
      errors.push(`[${tag} console] ${text}`)
    }
  })
}

const teacherContext = await browser.newContext({
  viewport: { width: 1500, height: 980 },
  permissions: ['camera'],
})
await teacherContext.addInitScript(() => {
  window.__cameraStreams = []
  const native = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
  navigator.mediaDevices.getUserMedia = async (...args) => {
    const stream = await native(...args)
    window.__cameraStreams.push(stream)
    return stream
  }
})
const page = await teacherContext.newPage()
watch(page, 'teacher')

const viewerContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
await viewerContext.addInitScript(() => {
  window.__viewerCameraRequests = 0
  const native = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices)
  if (native) {
    navigator.mediaDevices.getUserMedia = (...args) => {
      window.__viewerCameraRequests += 1
      return native(...args)
    }
  }
})
const viewer = await viewerContext.newPage()
watch(viewer, 'viewer')

try {
  await page.goto(`${TEACHER}/orasketch/session`, {
    waitUntil: 'networkidle',
    timeout: 90000,
  })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle', timeout: 90000 })
  await page.locator('.os-title-input').fill('Real Camera Test Lesson')
  await page.getByRole('button', { name: /start camera/i }).click()
  await page.waitForSelector('.os-camera-video', { timeout: 20000 })
  await page.waitForFunction(
    () => document.querySelector('.os-camera-video')?.videoWidth > 2,
    undefined,
    { timeout: 20000 },
  )
  const teacherPreview = await page.evaluate(async () => {
    const video = document.querySelector('.os-camera-video')
    const before = video.currentTime
    await new Promise((resolve) => setTimeout(resolve, 700))
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      before,
      after: video.currentTime,
      paused: video.paused,
      streams: window.__cameraStreams.length,
    }
  })
  check(
    teacherPreview.width >= 640 &&
      !teacherPreview.paused &&
      teacherPreview.after > teacherPreview.before,
    `teacher preview is playing real camera frames (${teacherPreview.width}x${teacherPreview.height})`,
  )

  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.waitForFunction(
    () => document.querySelector('.os-share-link input')?.value?.includes('/view/'),
    undefined,
    { timeout: 30000 },
  )
  const shareUrl = await page.locator('.os-share-link input').inputValue()
  console.log(`Share URL: ${shareUrl}`)
  check(
    shareUrl.includes('/view/') &&
      !/127\.0\.0\.1|localhost/.test(shareUrl),
    'share URL uses the LAN address',
  )
  await page.locator('.os-share-close').click()

  await viewer.goto(shareUrl, { waitUntil: 'networkidle', timeout: 90000 })
  await viewer.waitForSelector('.os-viewer-page', { timeout: 20000 })
  await viewer
    .waitForFunction(
      () => {
        const video = document.querySelector('.os-viewer-camera-video')
        const feed = video?.closest('.os-viewer-camera-feed')
        return (
          video &&
          video.videoWidth > 2 &&
          feed?.dataset.videoState === 'live' &&
          feed?.dataset.peerState === 'connected'
        )
      },
      undefined,
      { timeout: 60000 },
    )
    .catch(() => {})

  const portrait = await viewer.evaluate(async () => {
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    if (!video) return null
    const before = video.currentTime
    const frame = await Promise.race([
      new Promise((resolve) => {
        if (!video.requestVideoFrameCallback) {
          resolve(null)
          return
        }
        video.requestVideoFrameCallback((now, meta) =>
          resolve({ now, presentedFrames: meta.presentedFrames }),
        )
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
    ])
    await new Promise((resolve) => setTimeout(resolve, 700))
    return {
      width: video.videoWidth,
      height: video.videoHeight,
      before,
      after: video.currentTime,
      paused: video.paused,
      peerState: feed?.dataset.peerState || '',
      iceState: feed?.dataset.iceState || '',
      videoState: feed?.dataset.videoState || '',
      badge: document.querySelector('.os-viewer-camera-badge')?.textContent?.replace(/\s+/g, ' ').trim() || '',
      frame,
      cameraRequests: window.__viewerCameraRequests || 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(
    portrait && portrait.after > portrait.before && !portrait.paused,
    `student video advances real camera frames (${portrait?.width}x${portrait?.height})`,
  )
  check(
    portrait?.frame && portrait.frame.presentedFrames > 0,
    'student browser receives presented video frames',
  )
  check(
    portrait?.peerState === 'connected' &&
      ['connected', 'completed'].includes(portrait?.iceState) &&
      portrait?.videoState === 'live',
    `student peer and ICE are connected (${portrait?.peerState}/${portrait?.iceState}/${portrait?.videoState})`,
  )
  check(/live camera/i.test(portrait?.badge || ''), 'student badge only shows Live camera with frames')
  check(portrait?.cameraRequests === 0, 'student phone did not request camera permission')
  check(portrait?.overflow <= 1, 'portrait phone layout has no horizontal overflow')
  await viewer.screenshot({ path: path.join(OUT, 'real-portrait.png') })

  await viewer.setViewportSize({ width: 844, height: 390 })
  await viewer.waitForTimeout(1200)
  const landscape = await viewer.evaluate(() => {
    const video = document.querySelector('.os-viewer-camera-video')
    const feed = video?.closest('.os-viewer-camera-feed')
    return {
      width: video?.videoWidth || 0,
      state: feed?.dataset.videoState || '',
      peerState: feed?.dataset.peerState || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  check(
    landscape.width > 2 && landscape.state === 'live' && landscape.peerState === 'connected',
    'camera stays live after rotating to landscape',
  )
  check(landscape.overflow <= 1, 'landscape phone layout has no horizontal overflow')
  await viewer.screenshot({ path: path.join(OUT, 'real-landscape.png') })

  const cameraUsage = await page.evaluate(() => {
    const streams = window.__cameraStreams || []
    return {
      count: streams.length,
      tracks: streams.map((stream) => ({
        readyState: stream.getVideoTracks()[0]?.readyState,
        muted: stream.getVideoTracks()[0]?.muted,
      })),
    }
  })
  check(
    cameraUsage.count === 1,
    `sharing reused the preview camera instead of opening a second device (${cameraUsage.count} stream)`,
  )
  check(
    cameraUsage.tracks.every((track) => track.readyState === 'live'),
    'teacher camera track stays live while sharing',
  )

  await page.getByRole('button', { name: /share session/i }).click()
  await page.waitForSelector('.os-share-modal', { timeout: 10000 })
  await page.getByRole('button', { name: /stop sharing/i }).click()
  await viewer
    .waitForFunction(
      () =>
        document
          .querySelector('.os-viewer-empty strong')
          ?.textContent?.includes('ended'),
      undefined,
      { timeout: 15000 },
    )
    .catch(() => {})
  const ended = await viewer.evaluate(
    () => document.querySelector('.os-viewer-empty strong')?.textContent || '',
  )
  check(ended.includes('ended'), 'stopping the share ends the student session')
  await viewer.screenshot({ path: path.join(OUT, 'real-ended.png') })
} finally {
  await browser.close()
}

console.log(`Screenshots: ${OUT}`)
if (errors.length) {
  console.log('\nFailures:')
  errors.forEach((error) => console.log(` - ${error}`))
  process.exitCode = 1
} else {
  console.log('\nReal camera WebRTC: all checks passed.')
}
