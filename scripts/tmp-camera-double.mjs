import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: false,
  args: ['--autoplay-policy=no-user-gesture-required'],
})
const context = await browser.newContext({ permissions: ['camera'] })
const page = await context.newPage()
await page.goto('http://127.0.0.1:5173', { waitUntil: 'domcontentloaded' })
const result = await page.evaluate(async () => {
  const out = []
  for (let i = 0; i < 2; i += 1) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      const video = document.createElement('video')
      video.muted = true
      video.playsInline = true
      video.autoplay = true
      video.srcObject = stream
      document.body.appendChild(video)
      await video.play().catch(() => {})
      await new Promise((resolve) => setTimeout(resolve, 2500))
      const track = stream.getVideoTracks()[0]
      let frame = null
      if (video.requestVideoFrameCallback) {
        frame = await Promise.race([
          new Promise((resolve) => video.requestVideoFrameCallback((now, meta) => resolve({ now, meta }))),
          new Promise((resolve) => setTimeout(() => resolve(null), 2500)),
        ])
      }
      out.push({
        index: i,
        width: video.videoWidth,
        height: video.videoHeight,
        readyState: video.readyState,
        paused: video.paused,
        currentTime: video.currentTime,
        frame: Boolean(frame),
        trackReadyState: track.readyState,
        trackMuted: track.muted,
        settings: track.getSettings(),
      })
      stream.getTracks().forEach((t) => t.stop())
    } catch (error) {
      out.push({ index: i, error: `${error.name}: ${error.message}` })
    }
  }
  return out
})
console.log(JSON.stringify(result, null, 2))
await browser.close()
