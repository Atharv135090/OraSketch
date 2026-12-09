// End-to-end smoke test for the OraSketch live-share relay.
// Usage: node scripts/live-share-smoke.mjs [baseUrl]
const BASE = process.argv[2] || 'http://127.0.0.1:8000'
const WS_BASE = BASE.replace(/^http/, 'ws')

const errors = []
function check(condition, message) {
  const passed = Boolean(condition)
  if (!passed) errors.push(message)
  console.log(`${passed ? 'PASS' : 'FAIL'} ${message}`)
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url)
    const queue = []
    const waiters = []
    let closed = false
    socket.addEventListener('message', (event) => {
      let payload
      try {
        payload = JSON.parse(event.data)
      } catch {
        return
      }
      queue.push(payload)
      for (let i = waiters.length - 1; i >= 0; i -= 1) {
        if (waiters[i].match(payload)) {
          const waiter = waiters.splice(i, 1)[0]
          clearTimeout(waiter.timer)
          waiter.resolve(payload)
        }
      }
    })
    socket.addEventListener('close', () => {
      closed = true
      for (const waiter of waiters.splice(0)) {
        clearTimeout(waiter.timer)
        waiter.resolve({ type: '__closed__' })
      }
    })
    socket.addEventListener('open', () => resolve(handle), { once: true })
    socket.addEventListener('error', () => reject(new Error(`socket error ${url}`)))
    const handle = {
      socket,
      send(payload) {
        socket.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
      },
      next(predicate, timeout = 5000) {
        const match =
          typeof predicate === 'string' ? (payload) => payload.type === predicate : predicate
        const existing = queue.find(match)
        if (existing) {
          queue.splice(queue.indexOf(existing), 1)
          return Promise.resolve(existing)
        }
        if (closed) return Promise.resolve({ type: '__closed__' })
        return new Promise((res) => {
          const timer = setTimeout(() => {
            const index = waiters.findIndex((waiter) => waiter.resolve === res)
            if (index >= 0) waiters.splice(index, 1)
            res({ type: '__timeout__' })
          }, timeout)
          waiters.push({ match, resolve: res, timer })
        })
      },
      get closed() {
        return closed
      },
      close() {
        try {
          socket.close()
        } catch {}
      },
    }
  })
}

const json = async (path, init) => {
  const response = await fetch(`${BASE}${path}`, init)
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  const health = await json('/api/orasketch/health')
  check(health.status === 200 && health.body?.status === 'ok', 'backend health is ok')

  const network = await json('/api/orasketch/share/network')
  check(network.status === 200 && Boolean(network.body?.lan_ip), 'share network reports a LAN IP')
  console.log(`LAN IP: ${network.body?.lan_ip}:${network.body?.frontend_port}`)
  check(
    network.body?.lan_ip !== '127.0.0.1' && network.body?.lan_ip !== 'localhost',
    'share network does not report loopback',
  )

  const created = await json('/api/orasketch/share/sessions', { method: 'POST' })
  const { token, teacher_key: teacherKey } = created.body || {}
  check(created.status === 200 && Boolean(token), 'share session created')
  check(Boolean(teacherKey) && teacherKey !== token, 'teacher key differs from viewer token')

  // Teacher connects and becomes ready.
  const teacher = await connect(
    `${WS_BASE}/ws/live/${token}?role=teacher&key=${encodeURIComponent(teacherKey)}`,
  )
  const ready = await teacher.next('ready')
  check(ready.type === 'ready' && ready.role === 'teacher', 'teacher receives ready handshake')

  // Viewer connects read-only and receives an empty snapshot + present teacher.
  const viewer = await connect(`${WS_BASE}/ws/live/${token}`)
  const snapshot = await viewer.next('snapshot')
  check(snapshot.type === 'snapshot', 'viewer receives initial snapshot')
  check(snapshot.teacher_connected === true, 'viewer sees teacher presence in snapshot')
  check(Boolean(snapshot.viewer_id), 'viewer receives a stable viewer id')
  const joined = await teacher.next(
    (payload) =>
      payload.type === 'viewer_joined' && payload.viewer_id === snapshot.viewer_id,
    3000,
  )
  check(
    joined.type === 'viewer_joined' && joined.viewer_id === snapshot.viewer_id,
    'teacher is told which viewer joined',
  )
  const viewersEvent = await teacher.next(
    (payload) => payload.type === 'viewers' && payload.count >= 1,
    3000,
  )
  check(viewersEvent.type === 'viewers' && viewersEvent.count >= 1, 'teacher is told viewer count')

  // Teacher publishes; viewer receives.
  const state = {
    topic: 'Smoke Test Lesson',
    visual: { id: 'v1', kind: 'svg', svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
    frame: { x: 0.1, y: 0.2, w: 0.4, h: 0.3, rotation: 0 },
    view: 'CAMERA_OVERLAY',
    updatedAt: 1,
  }
  teacher.send({ type: 'state', state })
  const broadcast = await viewer.next('state')
  check(
    broadcast.type === 'state' &&
      broadcast.state?.topic === 'Smoke Test Lesson' &&
      broadcast.state?.visual?.id === 'v1',
    'teacher state broadcasts to viewer',
  )

  // WebRTC signaling is relayed in both directions without touching state.
  viewer.send({
    type: 'signal',
    signal: { type: 'offer', sdp: 'viewer-offer' },
  })
  const forwardedOffer = await teacher.next(
    (payload) =>
      payload.type === 'signal' &&
      payload.from === snapshot.viewer_id &&
      payload.signal?.type === 'offer',
    3000,
  )
  check(
    forwardedOffer.type === 'signal' && forwardedOffer.signal?.sdp === 'viewer-offer',
    'viewer WebRTC offer is relayed to teacher',
  )

  teacher.send({
    type: 'signal',
    to: snapshot.viewer_id,
    signal: { type: 'answer', sdp: 'teacher-answer' },
  })
  const forwardedAnswer = await viewer.next(
    (payload) => payload.type === 'signal' && payload.signal?.type === 'answer',
    3000,
  )
  check(
    forwardedAnswer.type === 'signal' && forwardedAnswer.signal?.sdp === 'teacher-answer',
    'teacher WebRTC answer is relayed to the targeted viewer',
  )

  teacher.send({ type: 'camera', status: 'live' })
  const cameraEvent = await viewer.next('camera', 3000)
  check(
    cameraEvent.type === 'camera' && cameraEvent.status === 'live',
    'teacher camera status broadcasts to viewers',
  )

  // New viewer receives the latest snapshot immediately.
  const viewer2 = await connect(`${WS_BASE}/ws/live/${token}`)
  const snapshot2 = await viewer2.next('snapshot')
  check(
    snapshot2.type === 'snapshot' && snapshot2.state?.topic === 'Smoke Test Lesson',
    'late viewer receives latest state snapshot',
  )
  check(snapshot2.camera === 'live', 'late viewer receives current camera status')

  // Viewer messages are only heartbeats; they must not be relayed as state.
  viewer.send({ type: 'state', state: { topic: 'hacked' } })
  const relayed = await teacher.next(
    (payload) => payload.type === 'state',
    1200,
  )
  check(relayed.type === '__timeout__', 'viewer cannot publish state (read-only enforced)')

  // Wrong teacher key is rejected.
  const intruder = await connect(
    `${WS_BASE}/ws/live/${token}?role=teacher&key=wrong-key`,
  )
  const rejected = await intruder.next((payload) => payload.type === 'error', 3000)
  check(
    rejected.type === 'error' && rejected.code === 'forbidden',
    'wrong teacher key is rejected',
  )
  intruder.close()

  // Unknown token is rejected.
  const ghost = await connect(`${WS_BASE}/ws/live/does-not-exist`)
  const notFound = await ghost.next((payload) => payload.type === 'error', 3000)
  check(notFound.type === 'error' && notFound.code === 'not_found', 'unknown token is rejected')
  ghost.close()

  // Oversized state is refused.
  const huge = { topic: 'x', blob: 'a'.repeat(260_000) }
  teacher.send({ type: 'state', state: huge })
  const tooLarge = await teacher.next((payload) => payload.type === 'error', 5000)
  check(tooLarge.type === 'error' && tooLarge.code === 'too_large', 'oversized state is rejected')

  // Viewer count reflects the two viewers and drops on disconnect.
  viewer2.close()
  const dropped = await teacher.next(
    (payload) => payload.type === 'viewers' && payload.count === 1,
    4000,
  )
  check(dropped.type === 'viewers' && dropped.count === 1, 'viewer count updates on disconnect')

  // Ending the session notifies and closes everyone.
  teacher.send({ type: 'end' })
  const endedViewer = await viewer.next('ended', 4000)
  check(endedViewer.type === 'ended', 'viewer receives ended event')
  await new Promise((resolve) => setTimeout(resolve, 600))
  check(viewer.closed, 'viewer socket closes when session ends')
  teacher.close()
  viewer.close()

  const afterEnd = await json('/api/orasketch/share/sessions', { method: 'POST' })
  check(afterEnd.status === 200, 'share sessions can be created after an end')
} catch (error) {
  errors.push(`script: ${error.message}`)
}

console.log('\n--- RESULT ---')
if (errors.length === 0) {
  console.log('Live share relay: all checks passed.')
} else {
  console.log(`Live share relay failures (${errors.length}):`)
  for (const error of errors) console.log(` - ${error}`)
  process.exitCode = 1
}
