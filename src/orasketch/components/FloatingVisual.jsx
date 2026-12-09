import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Eye, EyeOff, Maximize2, RotateCw, X } from 'lucide-react'
import { imageProxyUrl } from '../services/api'
import ThreeDVisual from './ThreeDVisual'

const MIN_WIDTH = 170
const MIN_HEIGHT = 120

const FloatingVisual = forwardRef(function FloatingVisual(
  {
    visual,
    onRemove,
    onFrameChange,
    onModelStateChange,
    className = '',
  },
  ref,
) {
  const containerRef = useRef(null)
  const threeDRef = useRef(null)
  const parentSizeRef = useRef({ width: 640, height: 400 })
  const [frame, setFrame] = useState({
    x: 22,
    y: 22,
    width: 380,
    height: 250,
    rotation: 0,
    hidden: false,
  })
  const frameRef = useRef(frame)
  frameRef.current = frame

  const measureParent = useCallback(() => {
    const rect = containerRef.current?.parentElement?.getBoundingClientRect()
    if (rect?.width > 0 && rect?.height > 0) {
      parentSizeRef.current = { width: rect.width, height: rect.height }
    }
    return parentSizeRef.current
  }, [])

  const defaultFrame = useCallback(() => {
    const { width: parentWidth, height: parentHeight } = measureParent()
    const width = Math.max(
      MIN_WIDTH,
      Math.min(420, parentWidth * 0.72, parentHeight * 1.28),
    )
    const height = Math.max(
      MIN_HEIGHT,
      Math.min(parentHeight * 0.78, width / 1.5),
    )
    return {
      x: 18,
      y: 18,
      width,
      height,
      rotation: 0,
      hidden: false,
    }
  }, [measureParent])

  const visualKey = visual
    ? visual.id || `${visual.type || 'visual'}:${visual.model || visual.title || ''}`
    : ''

  useEffect(() => {
    if (!visualKey) return
    setFrame(defaultFrame())
  }, [defaultFrame, visualKey])

  const reportFrame = useCallback(
    (nextFrame) => {
      if (!onFrameChange) return
      const { width: parentWidth, height: parentHeight } = measureParent()
      onFrameChange({
        x: Number((nextFrame.x / parentWidth).toFixed(4)),
        y: Number((nextFrame.y / parentHeight).toFixed(4)),
        width: Number((nextFrame.width / parentWidth).toFixed(4)),
        height: Number((nextFrame.height / parentHeight).toFixed(4)),
        rotation: nextFrame.rotation,
        hidden: nextFrame.hidden,
      })
    },
    [measureParent, onFrameChange],
  )

  useEffect(() => {
    reportFrame(frame)
  }, [frame, reportFrame])

  useEffect(() => {
    const parent = containerRef.current?.parentElement
    if (!parent || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => reportFrame(frameRef.current))
    observer.observe(parent)
    return () => observer.disconnect()
  }, [reportFrame])

  const beginDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startY = event.clientY
    const origin = { ...frameRef.current }
    const { width: parentWidth, height: parentHeight } = measureParent()

    const move = (moveEvent) => {
      setFrame((current) => ({
        ...current,
        x: Math.max(
          0,
          Math.min(
            parentWidth - Math.min(origin.width, parentWidth),
            origin.x + moveEvent.clientX - startX,
          ),
        ),
        y: Math.max(
          0,
          Math.min(
            parentHeight - Math.min(origin.height, parentHeight),
            origin.y + moveEvent.clientY - startY,
          ),
        ),
      }))
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
  }

  const beginResize = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startY = event.clientY
    const origin = { ...frameRef.current }
    const ratio = origin.width / Math.max(origin.height, 1)
    const { width: parentWidth, height: parentHeight } = measureParent()

    const move = (moveEvent) => {
      const nextWidth = Math.max(
        MIN_WIDTH,
        origin.width + moveEvent.clientX - startX,
      )
      const nextHeight = Math.max(
        MIN_HEIGHT,
        origin.height + moveEvent.clientY - startY,
      )
      const widthFromHeight = nextHeight * ratio
      let width =
        Math.abs(nextWidth - origin.width) > Math.abs(widthFromHeight - origin.width)
          ? nextWidth
          : widthFromHeight
      width = Math.min(width, Math.max(MIN_WIDTH, parentWidth - origin.x))
      const height = Math.min(
        width / ratio,
        Math.max(MIN_HEIGHT, parentHeight - origin.y),
      )
      setFrame((current) => ({
        ...current,
        width,
        height,
      }))
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
  }

  useImperativeHandle(ref, () => ({
    move: (dx, dy) =>
      setFrame((current) => ({
        ...current,
        x: Math.max(0, current.x + dx),
        y: Math.max(0, current.y + dy),
      })),
    resize: (factor) =>
      setFrame((current) => ({
        ...current,
        width: Math.max(MIN_WIDTH, current.width * factor),
        height: Math.max(MIN_HEIGHT, current.height * factor),
      })),
    rotate: (degrees) =>
      setFrame((current) => ({
        ...current,
        rotation: (current.rotation + degrees) % 360,
      })),
    hide: () => setFrame((current) => ({ ...current, hidden: true })),
    show: () => setFrame((current) => ({ ...current, hidden: false })),
    reset: () => setFrame(defaultFrame()),
    remove: () => onRemove?.(),
    rotateModel: (x, y) => threeDRef.current?.rotateModel(x, y),
    zoomModel: (factor) => threeDRef.current?.zoomModel(factor),
    resetModel: () => threeDRef.current?.resetModel(),
    toggleAutoRotate: () => threeDRef.current?.toggleAutoRotate(),
  }))

  if (!visual) return null

  if (frame.hidden) {
    return (
      <button
        type="button"
        className="os-overlay-hidden-pill"
        onClick={() => setFrame((current) => ({ ...current, hidden: false }))}
      >
        <Eye size={15} /> Show visual
      </button>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`os-floating-visual is-${visual.type || 'image'} ${className}`}
      style={{
        left: `${frame.x}px`,
        top: `${frame.y}px`,
        width: `${frame.width}px`,
        height: `${frame.height}px`,
        transform: `rotate(${frame.rotation}deg)`,
      }}
    >
      <div
        className="os-floating-head"
        onPointerDown={beginDrag}
        role="presentation"
        title="Drag to move"
      >
        <span className="os-floating-title">{visual.title || 'AI visual'}</span>
        <div className="os-floating-actions">
          <button
            type="button"
            title="Reset position and size"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setFrame(defaultFrame())}
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            title="Rotate visual frame"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() =>
              setFrame((current) => ({
                ...current,
                rotation: (current.rotation + 90) % 360,
              }))
            }
          >
            <RotateCw size={13} />
          </button>
          <button
            type="button"
            title="Hide"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => setFrame((current) => ({ ...current, hidden: true }))}
          >
            <EyeOff size={13} />
          </button>
          <button
            type="button"
            title="Remove"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onRemove}
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div className={`os-floating-body is-${visual.type || 'image'}`}>
        {visual.type === 'svg' ? (
          <div
            className="os-floating-svg"
            dangerouslySetInnerHTML={{ __html: visual.svg }}
          />
        ) : visual.type === '3d' ? (
          <ThreeDVisual
            key={visual.id || visual.model || '3d-model'}
            ref={threeDRef}
            model={visual.model || 'cube'}
            initialAutoRotate={visual.model === 'solar'}
            onStateChange={onModelStateChange}
          />
        ) : (
          <img
            src={imageProxyUrl(visual.url)}
            alt={visual.title || 'Teaching visual'}
            draggable={false}
          />
        )}
      </div>

      <div
        className="os-floating-resize"
        onPointerDown={beginResize}
        role="presentation"
        title="Drag to resize"
      />
    </div>
  )
})

export default FloatingVisual
