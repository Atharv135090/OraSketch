/**
 * Secure live speech service for OraSketch.
 *
 * Audio is sent to the local FastAPI WebSocket proxy. The Deepgram API key
 * never reaches the browser. If the proxy or Deepgram is unavailable, the
 * service falls back to the browser SpeechRecognition API.
 */
let activeStream = null
let activeRecorder = null
let activeSocket = null
let activeRecognition = null
let activeAudioContext = null
let listening = false
let fallbackStarted = false

function stopTracks() {
  if (!activeStream) return
  try {
    activeStream.getTracks().forEach((track) => track.stop())
  } catch {
    // Ignore cleanup errors.
  }
  activeStream = null
}

function stopRecorder() {
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    try {
      activeRecorder.stop()
    } catch {
      // Ignore cleanup errors.
    }
  }
  activeRecorder = null
}

function stopSocket() {
  if (activeSocket) {
    try {
      activeSocket.close()
    } catch {
      // Ignore cleanup errors.
    }
  }
  activeSocket = null
}

function stopRecognition() {
  if (activeRecognition) {
    try {
      activeRecognition.stop()
    } catch {
      // Ignore cleanup errors.
    }
  }
  activeRecognition = null
}

function setupAudioMeter(stream, onAudioLevel) {
  if (!onAudioLevel) return
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    activeAudioContext = new AudioContext()
    const source = activeAudioContext.createMediaStreamSource(stream)
    const analyser = activeAudioContext.createAnalyser()
    analyser.fftSize = 64
    source.connect(analyser)
    const data = new Uint8Array(analyser.frequencyBinCount)

    const tick = () => {
      if (!listening || !activeAudioContext) return
      analyser.getByteFrequencyData(data)
      let sum = 0
      for (let index = 0; index < data.length; index += 1) sum += data[index]
      onAudioLevel(sum / data.length)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  } catch {
    // The meter is optional.
  }
}

function chooseMimeType() {
  if (typeof MediaRecorder.isTypeSupported !== 'function') return 'audio/webm'
  if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
    return 'audio/webm;codecs=opus'
  }
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm'
  if (MediaRecorder.isTypeSupported('audio/mp4')) return 'audio/mp4'
  return ''
}

function startRecorder(stream, socket) {
  if (!stream || !socket) return
  try {
    const mimeType = chooseMimeType()
    activeRecorder = new MediaRecorder(
      stream,
      mimeType ? { mimeType } : undefined,
    )
    activeRecorder.ondataavailable = (event) => {
      if (
        event.data &&
        event.data.size > 0 &&
        activeSocket &&
        activeSocket.readyState === WebSocket.OPEN
      ) {
        activeSocket.send(event.data)
      }
    }
    activeRecorder.start(180)
  } catch {
    // If MediaRecorder fails, the fallback recognizer will take over.
  }
}

function startBrowserFallback(onTranscript, onError) {
  if (!listening || activeRecognition || fallbackStarted) return
  fallbackStarted = true

  stopRecorder()
  stopSocket()

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition
  if (!SpeechRecognition) {
    onError?.(
      new Error(
        'Live speech is unavailable. Start the OraSketch backend or use Chrome/Edge.',
      ),
    )
    return
  }

  try {
    const recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'en-US'

    recognition.onresult = (event) => {
      let text = ''
      let isFinal = false
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        text += event.results[index][0].transcript
        if (event.results[index].isFinal) isFinal = true
      }
      if (text.trim()) {
        onTranscript?.({
          text: text.trim(),
          isFinal,
          source: 'browser-speech',
        })
      }
    }

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        onError?.(
          new Error(
            'Microphone permission was denied. Allow microphone access in the browser address bar.',
          ),
        )
      }
    }

    recognition.onend = () => {
      if (listening) {
        try {
          recognition.start()
        } catch {
          // Ignore restart races.
        }
      }
    }

    recognition.start()
    activeRecognition = recognition
  } catch {
    onError?.(new Error('Could not start browser speech recognition.'))
  }
}

function connectDeepgram(onTranscript, onError) {
  const params = new URLSearchParams({
    model: 'nova-2',
    smart_format: 'true',
    interim_results: 'true',
    endpointing: '300',
    language: 'en-US',
    filler_words: 'false',
  })
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const url = `${protocol}//${window.location.host}/ws/stt?${params.toString()}`

  let connected = false
  const socket = new WebSocket(url)
  activeSocket = socket

  socket.onopen = () => {
    connected = true
    if (activeStream) startRecorder(activeStream, socket)
  }

  socket.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      if (data.type === 'proxy_status') return
      if (data.type === 'error') {
        startBrowserFallback(onTranscript, onError)
        return
      }

      const transcript = data.channel?.alternatives?.[0]?.transcript || ''
      if (transcript.trim()) {
        onTranscript?.({
          text: transcript.trim(),
          isFinal: Boolean(data.is_final),
          source: 'deepgram',
        })
      }
    } catch {
      // Ignore malformed frames.
    }
  }

  socket.onerror = () => {
    if (!connected) startBrowserFallback(onTranscript, onError)
  }

  socket.onclose = () => {
    if (listening && !connected) startBrowserFallback(onTranscript, onError)
  }

  window.setTimeout(() => {
    if (listening && !connected) startBrowserFallback(onTranscript, onError)
  }, 2200)
}

export async function startSpeech({ onTranscript, onAudioLevel, onError } = {}) {
  stopSpeech()
  listening = true
  fallbackStarted = false

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access is not supported in this browser.')
    }

    activeStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })

    setupAudioMeter(activeStream, onAudioLevel)
    connectDeepgram(onTranscript, onError)
    return true
  } catch (error) {
    listening = false
    stopSpeech()
    onError?.(error)
    throw error
  }
}

export function stopSpeech() {
  listening = false
  fallbackStarted = false
  stopRecognition()
  stopRecorder()
  stopSocket()
  stopTracks()

  if (activeAudioContext && activeAudioContext.state !== 'closed') {
    try {
      activeAudioContext.close()
    } catch {
      // Ignore cleanup errors.
    }
  }
  activeAudioContext = null
}

export function isSpeechActive() {
  return listening
}
