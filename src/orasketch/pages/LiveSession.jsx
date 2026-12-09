import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  LayoutPanelTop,
  Monitor,
  Save,
  ScanFace,
  Sparkles,
} from 'lucide-react'
import AssistantPanel from '../components/AssistantPanel'
import CameraPanel from '../components/CameraPanel'
import Whiteboard from '../components/Whiteboard'
import { generateSvg, parseCommand, searchImages } from '../services/api'
import { startSpeech, stopSpeech } from '../services/speech'
import { getSession, saveSession } from '../services/sessions'
import { getSettings } from '../services/settings'

export default function LiveSession() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const initialSettingsRef = useRef(null)
  if (!initialSettingsRef.current) {
    initialSettingsRef.current = getSettings()
  }
  const boardRef = useRef(null)
  const overlayRef = useRef(null)
  const currentObjectRef = useRef(null)
  const displayModeRef = useRef('WHITEBOARD')
  const currentVisualRef = useRef(null)
  const runCommandRef = useRef(null)
  const pendingJSONRef = useRef(null)
  const statusTimerRef = useRef(null)
  const lastCommandRef = useRef({ text: '', at: 0 })
  const sessionStartedRef = useRef(new Date().toISOString())

  const [title, setTitle] = useState('Untitled teaching session')
  const [sessionId, setSessionId] = useState('')
  const [loadedSession, setLoadedSession] = useState(null)
  const [isListening, setIsListening] = useState(false)
  const [audioLevel, setAudioLevel] = useState(0)
  const [micError, setMicError] = useState('')
  const [transcript, setTranscript] = useState([])
  const [interim, setInterim] = useState('')
  const [command, setCommand] = useState(null)
  const [commandHistory, setCommandHistory] = useState([])
  const [commandError, setCommandError] = useState('')
  const [imageResults, setImageResults] = useState([])
  const [currentVisual, setCurrentVisual] = useState(null)
  const [overlayVisual, setOverlayVisual] = useState(null)
  const [displayMode, setDisplayMode] = useState(
    initialSettingsRef.current.defaultDisplayMode === 'CAMERA_OVERLAY'
      ? 'CAMERA_OVERLAY'
      : 'WHITEBOARD',
  )
  const [cameraMode, setCameraMode] = useState(
    initialSettingsRef.current.cameraLayout || 'split',
  )
  const [cameraOn, setCameraOn] = useState(false)
  const [assistantBusy, setAssistantBusy] = useState(false)
  const [presentation, setPresentation] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')

  const showSuggestions =
    initialSettingsRef.current.showCommandSuggestions !== false

  displayModeRef.current = displayMode
  currentVisualRef.current = currentVisual

  const flashStatus = useCallback((message) => {
    setStatusMessage(message)
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(''), 3500)
  }, [])

  useEffect(() => {
    const id = searchParams.get('session')
    if (!id) return
    const saved = getSession(id)
    if (!saved) return

    setSessionId(saved.id)
    setLoadedSession(saved)
    setTitle(saved.title || 'Untitled teaching session')
    setTranscript(Array.isArray(saved.transcript) ? saved.transcript : [])
    setCommandHistory(
      Array.isArray(saved.commandHistory) ? saved.commandHistory : [],
    )
    setCurrentVisual(saved.visual || null)
    if (saved.displayMode) setDisplayMode(saved.displayMode)
    sessionStartedRef.current = saved.createdAt || new Date().toISOString()

    if (saved.whiteboardJSON) {
      if (boardRef.current) {
        boardRef.current.loadJSON(saved.whiteboardJSON)
      } else {
        pendingJSONRef.current = saved.whiteboardJSON
      }
    }
  }, [searchParams])

  const handleBoardReady = useCallback(() => {
    if (pendingJSONRef.current) {
      const json = pendingJSONRef.current
      pendingJSONRef.current = null
      boardRef.current?.loadJSON(json)
    }
  }, [])

  const placeVisualOnBoard = useCallback(async (visual) => {
    if (!visual) return null
    if (visual.placedOnBoard) return visual
    if (visual.type === 'svg') {
      const group = await boardRef.current?.addSvg(visual.svg)
      currentObjectRef.current = group || null
      return { ...visual, placedOnBoard: Boolean(group) }
    }
    if (visual.url) {
      const image = await boardRef.current?.addImage(visual.url)
      currentObjectRef.current = image || null
      return { ...visual, placedOnBoard: Boolean(image) }
    }
    return visual
  }, [])

  const applyVisual = useCallback(
    async (visual, target = 'WHITEBOARD') => {
      if (target === 'CAMERA_OVERLAY') {
        setCurrentVisual(visual)
        setOverlayVisual(visual)
        setDisplayMode('CAMERA_OVERLAY')
        return visual
      }

      setDisplayMode('WHITEBOARD')
      setOverlayVisual(null)
      const placed = await placeVisualOnBoard(visual)
      setCurrentVisual(placed)
      return placed
    },
    [placeVisualOnBoard],
  )

  const handleSvgCommand = useCallback(
    async (result) => {
      const data = await generateSvg({
        topic: result.topic || 'concept',
        labels: result.labels || [],
        visualType: result.visual_type,
        intent: result.intent,
      })
      const visual = {
        type: 'svg',
        svg: data.svg,
        title: data.topic || result.topic,
        labels: data.labels || result.labels || [],
      }
      await applyVisual(visual, displayModeRef.current)
      flashStatus(`Generated ${visual.title}`)
      return visual
    },
    [applyVisual, flashStatus],
  )

  const handleImageCommand = useCallback(
    async (result, autoPlace = true) => {
      const query = result.topic || result.subject || 'teaching visual'
      const data = await searchImages(query, 6)
      const images = data.images || []
      setImageResults(images)
      if (!images.length) {
        setCommandError(
          `No images were found for "${query}". Try a more specific topic.`,
        )
        return
      }
      if (autoPlace) {
        const first = images[0]
        const visual = {
          type: 'image',
          url: first.url,
          title: first.title,
          source: first.source,
          labels: result.labels || [],
        }
        await applyVisual(visual, displayModeRef.current)
        flashStatus(`Retrieved ${first.title}`)
      }
    },
    [applyVisual, flashStatus],
  )

  const annotate = useCallback(
    async (result) => {
      const visual = currentVisualRef.current
      if (!visual) {
        setCommandError('There is no visual to annotate yet. Generate one first.')
        return
      }

      if (visual.type === 'svg') {
        const labels =
          result.labels?.length > 0 ? result.labels : visual.labels || []
        const data = await generateSvg({
          topic: visual.title || result.topic || 'concept',
          labels,
          visualType: result.visual_type || 'SCIENCE_DIAGRAM',
          intent: 'GENERATE_DIAGRAM',
        })
        let placedOnBoard = false
        if (visual.placedOnBoard) {
          if (currentObjectRef.current) {
            boardRef.current?.removeObject(currentObjectRef.current)
          }
          currentObjectRef.current = await boardRef.current?.addSvg(data.svg)
          placedOnBoard = Boolean(currentObjectRef.current)
        }
        const updated = {
          type: 'svg',
          svg: data.svg,
          title: data.topic || visual.title,
          labels: data.labels || labels,
          placedOnBoard,
        }
        setCurrentVisual(updated)
        if (displayModeRef.current === 'CAMERA_OVERLAY') {
          setOverlayVisual(updated)
        }
      } else {
        const labels = result.labels?.length ? result.labels : ['Label']
        labels.forEach((label, index) => {
          boardRef.current?.addText(label, {
            x: 80 + index * 12,
            y: 90 + index * 44,
            width: 220,
            fontSize: 18,
          })
        })
      }
      flashStatus('Annotations added')
    },
    [flashStatus],
  )

  const applyModification = useCallback(
    (result) => {
      const action = `${result.action || ''} ${result.raw_text || ''}`.toLowerCase()
      const overlay = overlayRef.current

      if (action.includes('right')) {
        overlay?.move(40, 0)
        boardRef.current?.moveActive(40, 0)
      } else if (action.includes('left')) {
        overlay?.move(-40, 0)
        boardRef.current?.moveActive(-40, 0)
      } else if (action.includes('up') || action.includes('top')) {
        overlay?.move(0, -40)
        boardRef.current?.moveActive(0, -40)
      } else if (action.includes('down') || action.includes('bottom')) {
        overlay?.move(0, 40)
        boardRef.current?.moveActive(0, 40)
      }

      if (
        action.includes('bigger') ||
        action.includes('larger') ||
        action.includes('zoom in') ||
        action.includes('increase')
      ) {
        overlay?.resize(1.18)
        boardRef.current?.scaleActive(1.18)
      }
      if (
        action.includes('smaller') ||
        action.includes('shrink') ||
        action.includes('zoom out')
      ) {
        overlay?.resize(0.84)
        boardRef.current?.scaleActive(0.84)
      }
      if (action.includes('rotate')) {
        overlay?.rotate(90)
        boardRef.current?.rotateActive(90)
      }
      if (action.includes('blue')) boardRef.current?.setActiveColor('#2563eb')
      if (action.includes('green')) boardRef.current?.setActiveColor('#059669')
      if (action.includes('red')) boardRef.current?.setActiveColor('#e11d48')
      if (action.includes('hide')) overlay?.hide()

      flashStatus('Visual updated')
    },
    [flashStatus],
  )

  const executeCommand = useCallback(
    async (result) => {
      const intent = result.intent

      if (intent === 'CLEAR_CANVAS') {
        boardRef.current?.clear()
        currentObjectRef.current = null
        setCurrentVisual(null)
        setOverlayVisual(null)
        setImageResults([])
        flashStatus('Canvas cleared')
        return
      }

      if (intent === 'REMOVE_VISUAL') {
        boardRef.current?.removeLast()
        currentObjectRef.current = null
        setCurrentVisual(null)
        setOverlayVisual(null)
        setImageResults([])
        flashStatus('Visual removed')
        return
      }

      if (intent === 'MODIFY_VISUAL') {
        if (!currentVisualRef.current) {
          await handleSvgCommand(result)
        } else {
          applyModification(result)
        }
        return
      }

      if (intent === 'ADD_ANNOTATION') {
        await annotate(result)
        return
      }

      if (intent === 'RETRIEVE_IMAGE') {
        await handleImageCommand(result, true)
        return
      }

      if (intent === 'COMPARE_CONCEPTS') {
        await handleSvgCommand(result)
        return
      }

      const visualType = (result.visual_type || '').toUpperCase()
      if (visualType.includes('IMAGE')) {
        await handleImageCommand(result, true)
      } else {
        await handleSvgCommand(result)
      }
    },
    [annotate, applyModification, flashStatus, handleImageCommand, handleSvgCommand],
  )

  const runCommand = useCallback(
    async (rawText) => {
      const text = rawText?.trim()
      if (!text) return
      const now = Date.now()
      if (
        lastCommandRef.current.text === text.toLowerCase() &&
        now - lastCommandRef.current.at < 2500
      ) {
        return
      }
      lastCommandRef.current = { text: text.toLowerCase(), at: now }

      setAssistantBusy(true)
      setCommandError('')
      try {
        const parsed = await parseCommand(text)
        setCommand(parsed)
        setCommandHistory((previous) =>
          [
            {
              ...parsed,
              id: `command-${now}-${Math.random()}`,
              text,
              at: new Date().toISOString(),
            },
            ...previous,
          ].slice(0, 30),
        )
        await executeCommand(parsed)
      } catch (error) {
        setCommandError(error.message || 'Could not understand that command.')
      } finally {
        setAssistantBusy(false)
      }
    },
    [executeCommand],
  )
  runCommandRef.current = runCommand

  const handleTranscript = useCallback((data) => {
    if (!data?.text) return
    if (!data.isFinal) {
      setInterim(data.text)
      return
    }
    setInterim('')
    const entry = {
      id: `line-${Date.now()}-${Math.random()}`,
      text: data.text,
      at: new Date().toISOString(),
      source: data.source,
    }
    setTranscript((previous) => [...previous, entry].slice(-120))
    runCommandRef.current?.(data.text)
  }, [])

  const toggleMic = async () => {
    if (isListening) {
      stopSpeech()
      setIsListening(false)
      setAudioLevel(0)
      return
    }

    setMicError('')
    try {
      await startSpeech({
        onTranscript: handleTranscript,
        onAudioLevel: setAudioLevel,
        onError: (error) => {
          setMicError(error?.message || 'Microphone error')
        },
      })
      setIsListening(true)
    } catch (error) {
      setMicError(
        error?.message ||
          'Microphone permission was denied. Allow access in the browser address bar.',
      )
      setIsListening(false)
    }
  }

  const selectImage = useCallback(
    async (item, target) => {
      if (!item) return
      if (item === currentVisualRef.current && target === 'canvas') {
        const placed = await placeVisualOnBoard(item)
        setCurrentVisual(placed)
        setDisplayMode('WHITEBOARD')
        return
      }
      const visual =
        item.type && (item.svg || item.url)
          ? item
          : {
              type: 'image',
              url: item.url,
              title: item.title,
              source: item.source,
            }
      await applyVisual(visual, target === 'overlay' ? 'CAMERA_OVERLAY' : 'WHITEBOARD')
    },
    [applyVisual, placeVisualOnBoard],
  )

  const overlayImage = useCallback(
    async (item) => {
      if (!item) return
      const visual =
        item.type && (item.svg || item.url)
          ? item
          : {
              type: 'image',
              url: item.url,
              title: item.title,
              source: item.source,
            }
      const placed = await placeVisualOnBoard(visual)
      setCurrentVisual(placed)
      setOverlayVisual(placed)
      setDisplayMode('CAMERA_OVERLAY')
    },
    [placeVisualOnBoard],
  )

  const handleDisplayMode = useCallback(
    async (mode) => {
      if (mode === 'WHITEBOARD' && currentVisualRef.current) {
        const placed = await placeVisualOnBoard(currentVisualRef.current)
        setCurrentVisual(placed)
      }
      setDisplayMode(mode)
      if (mode === 'CAMERA_OVERLAY' && currentVisualRef.current) {
        setOverlayVisual(currentVisualRef.current)
      }
    },
    [placeVisualOnBoard],
  )

  const saveCurrentSession = useCallback(
    (silent = false) => {
      const record = saveSession({
        id: sessionId || undefined,
        title: title.trim() || 'Untitled teaching session',
        transcript,
        commandHistory,
        visual: currentVisualRef.current,
        whiteboardJSON: boardRef.current?.getJSON() || null,
        displayMode,
        createdAt: loadedSession?.createdAt || sessionStartedRef.current,
      })
      setSessionId(record.id)
      if (!silent) flashStatus('Session saved to this browser')
      return record
    },
    [
      commandHistory,
      displayMode,
      flashStatus,
      loadedSession,
      sessionId,
      title,
      transcript,
    ],
  )

  const endSession = () => {
    saveCurrentSession(true)
    stopSpeech()
    navigate('/orasketch/sessions')
  }

  useEffect(
    () => () => {
      stopSpeech()
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
    },
    [],
  )

  return (
    <div className={`os-live-page ${presentation ? 'is-presenting' : ''}`}>
      <header className="os-live-header">
        <div className="os-live-title">
          <span className="os-eyebrow">
            <Sparkles size={13} /> Live teaching session
          </span>
          <input
            className="os-title-input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Session title"
          />
        </div>

        <div className="os-live-status">
          <span className={`os-status-chip ${isListening ? 'live' : ''}`}>
            <span className="os-status-dot" /> {isListening ? 'Mic live' : 'Mic idle'}
          </span>
          <span className={`os-status-chip ${cameraOn ? 'live' : ''}`}>
            <span className="os-status-dot" /> {cameraOn ? 'Camera live' : 'Camera off'}
          </span>
          <span className="os-status-chip">
            <span className="os-status-dot ai" /> AI ready
          </span>
        </div>

        <div className="os-live-actions">
          <button
            type="button"
            className="os-btn os-btn-ghost"
            onClick={() => setPresentation((value) => !value)}
          >
            <Monitor size={15} />
            {presentation ? 'Exit presentation' : 'Presentation'}
          </button>
          <button
            type="button"
            className="os-btn os-btn-ghost"
            onClick={() => saveCurrentSession()}
          >
            <Save size={15} /> Save
          </button>
          <button type="button" className="os-btn os-btn-primary" onClick={endSession}>
            <CheckCircle2 size={15} /> End session
          </button>
        </div>
      </header>

      {statusMessage && <div className="os-toast">{statusMessage}</div>}
      {commandError && (
        <div className="os-page-alert">
          <span>{commandError}</span>
          <button type="button" onClick={() => setCommandError('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className={`os-live-grid camera-${cameraMode}`}>
        <CameraPanel
          cameraOn={cameraOn}
          onCameraChange={setCameraOn}
          displayMode={displayMode}
          onDisplayModeChange={handleDisplayMode}
          mode={cameraMode}
          onModeChange={setCameraMode}
          overlay={overlayVisual}
          overlayRef={overlayRef}
          onRemoveOverlay={() => setOverlayVisual(null)}
        />

        <section className="os-stage-panel">
          <div className="os-stage-head">
            <div>
              <span className="os-card-label">AI visual canvas</span>
              <h2>{currentVisual?.title || 'Interactive whiteboard'}</h2>
            </div>
            <div className="os-stage-tabs">
              <button
                type="button"
                className={displayMode === 'WHITEBOARD' ? 'active' : ''}
                onClick={() => handleDisplayMode('WHITEBOARD')}
              >
                <LayoutPanelTop size={14} /> Whiteboard
              </button>
              <button
                type="button"
                className={displayMode === 'CAMERA_OVERLAY' ? 'active' : ''}
                onClick={() => handleDisplayMode('CAMERA_OVERLAY')}
              >
                <ScanFace size={14} /> Camera overlay
              </button>
            </div>
          </div>

          <Whiteboard
            ref={boardRef}
            onReady={handleBoardReady}
            filename={title || 'orasketch-whiteboard'}
          />
        </section>

        {!presentation && (
          <AssistantPanel
            transcript={transcript}
            interimText={interim}
            isListening={isListening}
            onToggleMic={toggleMic}
            micError={micError}
            audioLevel={audioLevel}
            command={command}
            commandHistory={commandHistory}
            imageResults={imageResults}
            onSelectImage={selectImage}
            onOverlayImage={overlayImage}
            onSendCommand={runCommand}
            busy={assistantBusy}
            currentVisual={currentVisual}
            showSuggestions={showSuggestions}
          />
        )}
      </div>
    </div>
  )
}
