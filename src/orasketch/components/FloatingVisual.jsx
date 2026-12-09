import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { Eye, EyeOff, Maximize2, RotateCw, X } from 'lucide-react'
import { imageProxyUrl } from '../services/api'

const FloatingVisual = forwardRef(function FloatingVisual(
  { visual, onRemove, className = '' },
  ref,
) {
  const [frame, setFrame] = useState({
    x: 26,
    y: 26,
    width: 360,
    height: 240,
    rotation: 0,
    hidden: false,
  })
  const frameRef = useRef(frame)
  frameRef.current = frame

  useEffect(() => {
    if (!visual) return
    setFrame((current) => ({
      ...current,
      x: 22,
      y: 22,
      width: 360,
      height: 240,
      rotation: 0,
      hidden: false,
    }))
  }, [visual])

  const beginDrag = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startY = event.clientY
    const origin = { ...frameRef.current }

    const move = (moveEvent) => {
      setFrame((current) => ({
        ...current,
        x: Math.max(0, origin.x + moveEvent.clientX - startX),
        y: Math.max(0, origin.y + moveEvent.clientY - startY),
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

    const move = (moveEvent) => {
      const nextWidth = Math.max(160, origin.width + moveEvent.clientX - startX)
      const nextHeight = Math.max(
        120,
        origin.height + moveEvent.clientY - startY,
      )
      const widthFromHeight = nextHeight * ratio
      const width =
        Math.abs(nextWidth - origin.width) > Math.abs(widthFromHeight - origin.width)
          ? nextWidth
          : widthFromHeight
      setFrame((current) => ({
        ...current,
        width,
        height: width / ratio,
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
        width: Math.max(160, current.width * factor),
        height: Math.max(110, current.height * factor),
      })),
    rotate: (degrees) =>
      setFrame((current) => ({
        ...current,
        rotation: (current.rotation + degrees) % 360,
      })),
    hide: () => setFrame((current) => ({ ...current, hidden: true })),
    show: () => setFrame((current) => ({ ...current, hidden: false })),
    reset: () =>
      setFrame({
        x: 22,
        y: 22,
        width: 360,
        height: 240,
        rotation: 0,
        hidden: false,
      }),
    remove: () => onRemove?.(),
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
      className={`os-floating-visual ${className}`}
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
            onClick={() =>
              setFrame({
                x: 22,
                y: 22,
                width: 360,
                height: 240,
                rotation: 0,
                hidden: false,
              })
            }
          >
            <Maximize2 size={13} />
          </button>
          <button
            type="button"
            title="Rotate"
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

      <div className="os-floating-body">
        {visual.type === 'svg' ? (
          <div
            className="os-floating-svg"
            dangerouslySetInnerHTML={{ __html: visual.svg }}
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
