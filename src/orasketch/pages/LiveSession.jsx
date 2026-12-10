import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Camera,
  CheckCircle2,
  Columns3,
  LayoutPanelTop,
  Maximize,
  Minimize,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Save,
  ScanFace,
  Share2,
  Sparkles,
} from 'lucide-react'
import AssistantPanel from '../components/AssistantPanel'
import CameraPanel from '../components/CameraPanel'
import ShareSessionModal from '../components/ShareSessionModal'
import Whiteboard from '../components/Whiteboard'
import { generateSvg, parseCommand, searchImages } from '../services/api'
import {
  buildShareUrl,
  createShareSession,
  getShareNetwork,
  useTeacherShare,
} from '../services/liveShare'
import { resolveLocalCommand } from '../services/localCommands'
import { startSpeech, stopSpeech } from '../services/speech'
import { getSession, saveSession } from '../services/sessions'
import { getSettings } from '../services/settings'

const VIEW_MODES = [
  { id: 'split', label: 'Split view', icon: Columns3 },
  { id: 'camera', label: 'Camera focus', icon: Camera },
  { id: 'whiteboard', label: 'Whiteboard focus', icon: PenTool },
  { id: 'fullscreen', label: 'Fullscreen camera', icon: Maximize },
]

const VIEW_HINTS = {
  split: 'Camera, whiteboard and AI assistant',
  camera: 'Large camera with AI assistant',
  whiteboard: 'Large whiteboard with AI assistant',
  fullscreen: 'Immersive camera with floating AI controls',
}

function normalizeViewMode(value) {
  if (value === 'camera' || value === 'full') return 'camera'
  if (value === 'whiteboard' || value === 'pip') return 'whiteboard'
  return 'split'
}

const LOCAL_INTENTS = {
  show3d: 'GENERATE_3D_MODEL',
  modelRotate: 'ROTATE_VISUAL',
  modelZoom: 'MODIFY_VISUAL',
  modelReset: 'MODIFY_VISUAL',
  modelAutoRotate: 'MODIFY_VISUAL',
  camera: 'SWITCH_DISPLAY_MODE',
  whiteboard: 'SWITCH_DISPLAY_MODE',
  hide: 'HIDE_VISUAL',
  show: 'SHOW_VISUAL',
  remove: 'REMOVE_VISUAL',
  clear: 'CLEAR_CANVAS',
  reset: 'MODIFY_VISUAL',
  resize: 'RESIZE_VISUAL',
  move: 'MOVE_VISUAL',
  rotate: 'ROTATE_VISUAL',
  startCamera: 'START_CAMERA',
  stopCamera: 'STOP_CAMERA',
  share: 'SHARE_SESSION',
}

const LOCAL_EXPLANATIONS = {
  show3d: 'Loading an interactive 3D model over the camera feed.',
  modelRotate: 'Rotating the interactive 3D model.',
  modelZoom: 'Zooming the interactive 3D model.',
  modelReset: 'Resetting the 3D camera and model orientation.',
  modelAutoRotate: 'Toggling automatic 3D model rotation.',
  camera: 'Moving the current visual over the camera feed.',
  whiteboard: 'Moving the current visual to the whiteboard.',
  hide: 'Hiding the current teaching visual.',
  show: 'Showing the current teaching visual.',
  remove: 'Removing the current visual.',
  clear: 'Clearing the visual canvas.',
  reset: 'Resetting the visual position and size.',
  resize: 'Resizing the current teaching visual.',
  move: 'Moving the current teaching visual.',
  rotate: 'Rotating the current teaching visual.',
  startCamera: 'Starting the live camera.',
  stopCamera: 'Stopping the live camera.',
  share: 'Creating a QR code for the live student session.',
}

function localCommandResult(local, text, displayMode) {
  const is3D = local.kind === 'show3d' || local.kind.startsWith('model')
  return {
    intent: LOCAL_INTENTS[local.kind] || 'MODIFY_VISUAL',
    subject: '',
    topic: local.model?.title || '',
    visual_type: is3D ? 'THREE_D_MODEL' : '',
    display_mode:
      local.kind === 'show3d' || local.kind === 'camera' || is3D
        ? 'CAMERA_OVERLAY'
        : local.kind === 'whiteboard'
          ? 'WHITEBOARD'
          : displayMode,
    labels: local.model?.labels || [],
    action: text,
    confidence: 1,
    source: 'local',
    explanation: LOCAL_EXPLANATIONS[local.kind] || 'Handled locally.',
    raw_text: text,
  }
}

function makeVisualId() {
  return `visual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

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
  const changeViewModeRef = useRef(null)
  const executeLocalCommandRef = useRef(null)
  const openShareDialogRef = useRef(null)
  const pendingJSONRef = useRef(null)
  const statusTimerRef = useRef(null)
  const boardChangeTimerRef = useRef(null)
  const lastCommandRef = useRef({ text: '', at: 0 })
  const sessionStartedRef = useRef(new Date().toISOString())
  const gridRef = useRef(null)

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
  const [viewMode, setViewMode] = useState(() =>
    normalizeViewMode(initialSettingsRef.current.cameraLayout),
  )
  const [assistantCollapsed, setAssistantCollapsed] = useState(false)
  const [cameraOn, setCameraOn] = useState(false)
  const [teacherCameraStream, setTeacherCameraStream] = useState(null)
  const [assistantBusy, setAssistantBusy] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [overlayFrame, setOverlayFrame] = useState(null)
  const [boardSnapshot, setBoardSnapshot] = useState(null)
  const [modelState, setModelState] = useState(null)
  const [share, setShare] = useState(null)
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [shareBusy, setShareBusy] = useState(false)
  const [shareError, setShareError] = useState('')

  const viewModeRef = useRef(viewMode)
  const previousViewModeRef = useRef(
    viewMode === 'fullscreen' ? 'split' : viewMode,
  )

  const showSuggestions =
    initialSettingsRef.current.showCommandSuggestions !== false

  displayModeRef.current = displayMode
  currentVisualRef.current = currentVisual
  viewModeRef.current = viewMode

  const sharePayload = useMemo(() => {
    const serializeVisual = (visual) => {
      if (!visual) return null
      const shared = {
        id: visual.id || visual.title || visual.type,
        type: visual.type || 'image',
        title: visual.title || '',
        labels: Array.isArray(visual.labels) ? visual.labels : [],
      }
      if (visual.type === 'svg') shared.svg = visual.svg
      if (visual.type === 'image') {
        shared.url = visual.url
        shared.source = visual.source || ''
      }
      if (visual.type === '3d') {
        shared.model = visual.model || 'cube'
      }
      return shared
    }

    const sharedVisual = serializeVisual(currentVisual)
    const sharedOverlayVisual = serializeVisual(overlayVisual)

    return {
      version: 1,
      topic: title.trim() || 'Untitled teaching session',
      displayMode,
      viewMode,
      visual: sharedVisual,
      whiteboard:
        boardSnapshot && boardSnapshot.length <= 180_000
          ? { json: boardSnapshot }
          : null,
      // Publish the overlay frame/visual even in whiteboard mode so students
      // keep the exact position, scale, rotation and visibility when the
      // teacher switches back to camera overlay. The viewer decides whether
      // the overlay is drawn based on the shared displayMode.
      overlay: sharedOverlayVisual
        ? {
            frame: overlayFrame,
            hidden: Boolean(overlayFrame?.hidden),
            visible: true,
            visual: sharedOverlayVisual,
          }
        : overlayFrame
          ? {
              frame: overlayFrame,
              hidden: Boolean(overlayFrame?.hidden),
              visible: false,
              visual: null,
            }
          : null,
      model: currentVisual?.type === '3d' ? modelState : null,
      updatedAt: Date.now(),
    }
  }, [
    boardSnapshot,
    currentVisual,
    displayMode,
    modelState,
    overlayFrame,
    overlayVisual,
    title,
    viewMode,
  ])

  const {
    status: shareStatus,
    viewerCount,
    endShareConnection,
    cameraStatus: shareCameraStatus,
    cameraError: shareCameraError,
    retryCamera: retryShareCamera,
  } = useTeacherShare({
    token: share?.token,
    teacherKey: share?.teacherKey,
    state: sharePayload,
    enabled: Boolean(share),
    sourceStream: teacherCameraStream,
  })

  const flashStatus = useCallback((message) => {
    setStatusMessage(message)
    if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
    statusTimerRef.current = window.setTimeout(() => setStatusMessage(''), 3500)
  }, [])

  const handleOverlayFrameChange = useCallback((nextFrame) => {
    setOverlayFrame(nextFrame)
  }, [])

  const handleBoardChange = useCallback((json) => {
    if (!json) return
    if (boardChangeTimerRef.current) {
      window.clearTimeout(boardChangeTimerRef.current)
    }
    boardChangeTimerRef.current = window.setTimeout(() => {
      boardChangeTimerRef.current = null
      setBoardSnapshot(json.length <= 180_000 ? json : null)
    }, 220)
  }, [])

  const handleModelStateChange = useCallback((nextState) => {
    setModelState(nextState)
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
      if (visual?.type === '3d') {
        setCurrentVisual(visual)
        setOverlayVisual(visual)
        setModelState(null)
        setDisplayMode('CAMERA_OVERLAY')
        if (viewModeRef.current === 'whiteboard') setViewMode('camera')
        return visual
      }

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
        id: makeVisualId(),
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
          id: makeVisualId(),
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
          id: visual.id || makeVisualId(),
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
      const is3D = currentVisualRef.current?.type === '3d'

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
        action.includes('increase')
      ) {
        overlay?.resize(1.18)
        boardRef.current?.scaleActive(1.18)
      }
      if (
        action.includes('smaller') ||
        action.includes('shrink') ||
        action.includes('decrease')
      ) {
        overlay?.resize(0.84)
        boardRef.current?.scaleActive(0.84)
      }
      if (action.includes('zoom in') || action.includes('zoom into')) {
        if (is3D) overlay?.zoomModel(1.22)
        else {
          overlay?.resize(1.18)
          boardRef.current?.scaleActive(1.18)
        }
      }
      if (action.includes('zoom out')) {
        if (is3D) overlay?.zoomModel(0.82)
        else {
          overlay?.resize(0.84)
          boardRef.current?.scaleActive(0.84)
        }
      }
      if (action.includes('rotate') || action.includes('spin')) {
        if (is3D) overlay?.rotateModel(0.12, 0.7)
        else {
          overlay?.rotate(90)
          boardRef.current?.rotateActive(90)
        }
      }
      if (action.includes('reset')) {
        overlay?.reset()
        boardRef.current?.resetActive()
      }
      if (action.includes('blue')) boardRef.current?.setActiveColor('#2563eb')
      if (action.includes('green')) boardRef.current?.setActiveColor('#059669')
      if (action.includes('red')) boardRef.current?.setActiveColor('#e11d48')
      if (action.includes('hide')) {
        overlay?.hide()
        boardRef.current?.setActiveVisible(false)
      }
      if (action.includes('show') && !action.includes('show me')) {
        overlay?.show()
        boardRef.current?.setActiveVisible(true)
      }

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
        const local = resolveLocalCommand(text, {
          hasVisual: Boolean(currentVisualRef.current),
          has3DVisual: currentVisualRef.current?.type === '3d',
        })
        if (local) {
          const localResult = localCommandResult(
            local,
            text,
            displayModeRef.current,
          )
          setCommand(localResult)
          setCommandHistory((previous) =>
            [
              {
                ...localResult,
                id: `command-${now}-${Math.random()}`,
                text,
                at: new Date().toISOString(),
              },
              ...previous,
            ].slice(0, 30),
          )
          await executeLocalCommandRef.current?.(local, text)
          return
        }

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
        item.type && (item.svg || item.url || item.type === '3d')
          ? item
          : {
              id: makeVisualId(),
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
        item.type && (item.svg || item.url || item.type === '3d')
          ? item
          : {
              id: makeVisualId(),
              type: 'image',
              url: item.url,
              title: item.title,
              source: item.source,
            }
      await applyVisual(visual, 'CAMERA_OVERLAY')
    },
    [applyVisual],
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

  const changeViewMode = useCallback(
    async (mode) => {
      if (mode === 'fullscreen') {
        if (viewModeRef.current !== 'fullscreen') {
          previousViewModeRef.current = viewModeRef.current
        }
        setAssistantCollapsed(false)
        setViewMode('fullscreen')
        const element = gridRef.current
        if (element && !document.fullscreenElement) {
          try {
            await element.requestFullscreen()
          } catch {
            flashStatus(
              'Fullscreen was blocked by the browser. Showing the immersive layout instead.',
            )
          }
        }
        await handleDisplayMode('CAMERA_OVERLAY')
        return
      }

      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen()
        } catch {
          // The browser may already have exited fullscreen.
        }
      }
      previousViewModeRef.current = mode
      setViewMode(mode)
      setAssistantCollapsed(false)

      if (mode === 'camera') {
        await handleDisplayMode('CAMERA_OVERLAY')
      } else if (mode === 'whiteboard') {
        await handleDisplayMode('WHITEBOARD')
        setOverlayVisual(null)
      }
    },
    [flashStatus, handleDisplayMode],
  )

  changeViewModeRef.current = changeViewMode

  const executeLocalCommand = useCallback(
    async (local) => {
      const overlay = overlayRef.current

      switch (local.kind) {
        case 'show3d': {
          const visual = {
            id: makeVisualId(),
            type: '3d',
            model: local.model.id,
            title: local.model.title,
            labels: local.model.labels || [],
          }
          await applyVisual(visual, 'CAMERA_OVERLAY')
          flashStatus(`Showing ${visual.title}`)
          return
        }
        case 'camera':
          if (viewModeRef.current === 'whiteboard') {
            await changeViewModeRef.current?.('camera')
          } else {
            await handleDisplayMode('CAMERA_OVERLAY')
          }
          flashStatus('Visuals now appear over the camera')
          return
        case 'whiteboard':
          if (
            viewModeRef.current === 'camera' ||
            viewModeRef.current === 'fullscreen'
          ) {
            await changeViewModeRef.current?.('whiteboard')
          } else {
            await handleDisplayMode('WHITEBOARD')
          }
          flashStatus('Visual now appears on the whiteboard')
          return
        case 'modelRotate':
          overlay?.rotateModel(local.x, local.y)
          flashStatus('Rotating the 3D model')
          return
        case 'modelZoom':
          overlay?.zoomModel(local.factor)
          flashStatus(
            local.factor > 1
              ? 'Zooming into the 3D model'
              : 'Zooming out of the 3D model',
          )
          return
        case 'modelReset':
          overlay?.resetModel()
          flashStatus('3D view reset')
          return
        case 'modelAutoRotate':
          overlay?.toggleAutoRotate()
          flashStatus('3D rotation updated')
          return
        case 'startCamera':
          setCameraOn(true)
          if (viewModeRef.current === 'whiteboard') {
            await changeViewModeRef.current?.('camera')
          }
          flashStatus('Starting the live camera')
          return
        case 'stopCamera':
          setCameraOn(false)
          flashStatus('Live camera stopped')
          return
        case 'share':
          openShareDialogRef.current?.()
          flashStatus('Preparing the student QR code')
          return
        case 'hide':
          overlay?.hide()
          boardRef.current?.setActiveVisible(false)
          flashStatus('Visual hidden')
          return
        case 'show':
          overlay?.show()
          boardRef.current?.setActiveVisible(true)
          flashStatus('Visual shown')
          return
        case 'remove':
          if (currentObjectRef.current) {
            boardRef.current?.removeObject(currentObjectRef.current)
          } else {
            boardRef.current?.removeLast()
          }
          currentObjectRef.current = null
          setCurrentVisual(null)
          setOverlayVisual(null)
          setImageResults([])
          flashStatus('Visual removed')
          return
        case 'clear':
          boardRef.current?.clear()
          currentObjectRef.current = null
          setCurrentVisual(null)
          setOverlayVisual(null)
          setImageResults([])
          flashStatus('Canvas cleared')
          return
        case 'reset':
          overlay?.reset()
          boardRef.current?.resetActive()
          flashStatus('Visual placement reset')
          return
        case 'resize':
          overlay?.resize(local.factor)
          boardRef.current?.scaleActive(local.factor)
          flashStatus('Visual resized')
          return
        case 'move':
          overlay?.move(local.dx, local.dy)
          boardRef.current?.moveActive(local.dx, local.dy)
          flashStatus('Visual moved')
          return
        case 'rotate':
          overlay?.rotate(local.degrees)
          boardRef.current?.rotateActive(local.degrees)
          flashStatus('Visual rotated')
          return
        default:
          flashStatus('Visual updated')
      }
    },
    [applyVisual, flashStatus, handleDisplayMode],
  )

  executeLocalCommandRef.current = executeLocalCommand

  const exitFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        // The browser may already have exited fullscreen.
      }
    }
    setViewMode(
      previousViewModeRef.current === 'fullscreen'
        ? 'split'
        : previousViewModeRef.current,
    )
    setAssistantCollapsed(false)
  }, [])

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (document.fullscreenElement === gridRef.current) {
        setViewMode('fullscreen')
        return
      }
      if (viewModeRef.current === 'fullscreen') {
        setViewMode(
          previousViewModeRef.current === 'fullscreen'
            ? 'split'
            : previousViewModeRef.current,
        )
        setAssistantCollapsed(false)
      }
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const openShareDialog = useCallback(async () => {
    setShareModalOpen(true)
    setShareError('')
    if (share) return

    setShareBusy(true)
    setBoardSnapshot(boardRef.current?.getJSON() || null)
    try {
      const [created, network] = await Promise.all([
        createShareSession(),
        getShareNetwork(),
      ])
      setShare({
        ...created,
        network,
        url: buildShareUrl(created.token, network),
      })
    } catch (error) {
      setShareError(
        error?.message ||
          'Could not create a share link. Make sure the backend is running.',
      )
    } finally {
      setShareBusy(false)
    }
  }, [share])
  openShareDialogRef.current = openShareDialog

  const stopSharing = useCallback(() => {
    endShareConnection()
    setShare(null)
    setShareError('')
    setShareModalOpen(false)
    flashStatus('Live sharing stopped')
  }, [endShareConnection, flashStatus])

  useEffect(() => {
    if (!share) return
    if (shareStatus === 'expired' || shareStatus === 'forbidden') {
      setShare(null)
      setShareError('The previous share link expired. Generate a new QR code.')
    }
  }, [share, shareStatus])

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
    endShareConnection()
    setShare(null)
    saveCurrentSession(true)
    stopSpeech()
    navigate('/orasketch/sessions')
  }

  useEffect(
    () => () => {
      stopSpeech()
      if (statusTimerRef.current) window.clearTimeout(statusTimerRef.current)
      if (boardChangeTimerRef.current) {
        window.clearTimeout(boardChangeTimerRef.current)
      }
    },
    [],
  )

  return (
    <div className={`os-live-page view-${viewMode}`}>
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
            className={`os-btn os-btn-ghost os-share-action ${
              share && shareStatus === 'connected' ? 'is-live' : ''
            }`}
            onClick={openShareDialog}
          >
            <Share2 size={15} /> Share session
            {share && (
              <span className="os-share-count">{viewerCount}</span>
            )}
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

      <div className="os-live-toolbar">
        <div
          className="os-view-switcher"
          role="group"
          aria-label="Live teaching view mode"
        >
          {VIEW_MODES.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`os-view-btn ${viewMode === item.id ? 'active' : ''}`}
                onClick={() => changeViewMode(item.id)}
                aria-pressed={viewMode === item.id}
                title={VIEW_HINTS[item.id]}
              >
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
        <span className="os-view-hint">{VIEW_HINTS[viewMode]}</span>
      </div>

      {statusMessage && viewMode !== 'fullscreen' && (
        <div className="os-toast">{statusMessage}</div>
      )}

      <div ref={gridRef} className={`os-live-grid view-${viewMode}`}>
        {viewMode === 'fullscreen' && (
          <div className="os-fs-dock">
            <span className="os-fs-live">
              <span className="os-status-dot live" /> Live teaching
            </span>
            <button
              type="button"
              className="os-fs-btn"
              onClick={() => setAssistantCollapsed((value) => !value)}
              aria-expanded={!assistantCollapsed}
            >
              {assistantCollapsed ? (
                <PanelRightOpen size={15} />
              ) : (
                <PanelRightClose size={15} />
              )}
              {assistantCollapsed ? 'Show AI' : 'Hide AI'}
            </button>
            <button
              type="button"
              className="os-fs-btn os-fs-exit"
              onClick={exitFullscreen}
            >
              <Minimize size={15} /> Exit fullscreen
            </button>
          </div>
        )}

        <CameraPanel
          cameraOn={cameraOn}
          onCameraChange={setCameraOn}
          onStreamChange={setTeacherCameraStream}
          displayMode={displayMode}
          onDisplayModeChange={handleDisplayMode}
          overlay={overlayVisual}
          overlayRef={overlayRef}
          onRemoveOverlay={() => setOverlayVisual(null)}
          onOverlayFrameChange={handleOverlayFrameChange}
          onOverlayModelChange={handleModelStateChange}
          forceOverlay={viewMode === 'camera' || viewMode === 'fullscreen'}
          isFullscreen={viewMode === 'fullscreen'}
          onEnterFullscreen={() => changeViewMode('fullscreen')}
          onExitFullscreen={exitFullscreen}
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
            onChange={handleBoardChange}
            filename={title || 'orasketch-whiteboard'}
          />
        </section>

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
          collapsed={assistantCollapsed}
          onCollapse={
            viewMode === 'fullscreen'
              ? () => setAssistantCollapsed(true)
              : undefined
          }
          commandError={commandError}
          onDismissError={() => setCommandError('')}
        />

        {viewMode === 'fullscreen' && statusMessage && (
          <div className="os-fs-toast">{statusMessage}</div>
        )}

        {viewMode === 'fullscreen' && assistantCollapsed && (
          <button
            type="button"
            className="os-fs-ai-pill"
            onClick={() => setAssistantCollapsed(false)}
            aria-label="Show AI assistant panel"
          >
            <Sparkles size={16} />
            <span>AI assistant</span>
          </button>
        )}

        <ShareSessionModal
          open={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          onStart={openShareDialog}
          onEnd={stopSharing}
          share={share}
          status={shareStatus}
          viewerCount={viewerCount}
          cameraStatus={shareCameraStatus}
          cameraError={shareCameraError}
          onRetryCamera={retryShareCamera}
          busy={shareBusy}
          error={shareError}
        />
      </div>
    </div>
  )
}
