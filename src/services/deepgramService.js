/**
 * Legacy Voice Canvas speech service.
 *
 * The working implementation now delegates to the secure OraSketch speech
 * service, which streams through the FastAPI proxy and never exposes the
 * Deepgram API key in the browser.
 */
export {
  startSpeech as startLiveStreaming,
  stopSpeech as stopLiveStreaming,
  isSpeechActive as isCurrentlyListening,
} from '../orasketch/services/speech'
