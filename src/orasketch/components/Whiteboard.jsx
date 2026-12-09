import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import * as fabric from 'fabric'
import {
  ArrowRight,
  Circle,
  Copy,
  Download,
  Eraser,
  FileText,
  Image as ImageIcon,
  MousePointer2,
  Pencil,
  Redo2,
  RotateCw,
  Square,
  Trash2,
  Triangle,
  Type,
  Undo2,
} from 'lucide-react'
import { imageProxyUrl } from '../services/api'
import {
  downloadSvg,
  exportCanvasPDF,
  exportCanvasPNG,
} from '../services/export'

const WHITEBOARD_BG = '#f8fafc'

function serializeCanvas(canvas) {
  if (!canvas) return null
  const json = canvas.toJSON()
  json.width = canvas.getWidth()
  json.height = canvas.getHeight()
  json.background = WHITEBOARD_BG
  return JSON.stringify(json)
}

const Whiteboard = forwardRef(function Whiteboard(
  {
    className = '',
    onReady,
    onSelectionChange,
    onObjectCountChange,
    onChange,
    filename = 'orasketch-whiteboard',
  },
  ref,
) {
  const canvasElementRef = useRef(null)
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const historyRef = useRef({ stack: [], index: -1, suspended: false })
  const [drawingMode, setDrawingMode] = useState(false)
  const [hasObjects, setHasObjects] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const fileInputRef = useRef(null)

  const notifyCount = useCallback(
    (count) => {
      setHasObjects(count > 0)
      onObjectCountChange?.(count)
    },
    [onObjectCountChange],
  )

  const snapshot = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas || historyRef.current.suspended) return
    const json = JSON.stringify(canvas.toJSON())
    const history = historyRef.current
    if (history.stack[history.index] === json) return
    history.stack = history.stack.slice(0, history.index + 1)
    history.stack.push(json)
    if (history.stack.length > 60) history.stack.shift()
    history.index = history.stack.length - 1
  }, [])

  const restore = useCallback(async (json) => {
    const canvas = canvasRef.current
    if (!canvas || !json) return
    historyRef.current.suspended = true
    await canvas.loadFromJSON(json)
    canvas.backgroundColor = WHITEBOARD_BG
    canvas.renderAll()
    historyRef.current.suspended = false
    notifyCount(canvas.getObjects().length)
    onChange?.(serializeCanvas(canvas))
  }, [notifyCount, onChange])

  useEffect(() => {
    const element = canvasElementRef.current
    const wrapper = wrapRef.current
    if (!element || !wrapper) return undefined

    const canvas = new fabric.Canvas(element, {
      backgroundColor: WHITEBOARD_BG,
      preserveObjectStacking: true,
      selection: true,
    })
    canvasRef.current = canvas

    const updateSize = () => {
      const width = Math.max(360, wrapper.clientWidth)
      const height = Math.max(360, wrapper.clientHeight)
      if (canvas.getWidth() !== width || canvas.getHeight() !== height) {
        canvas.setDimensions({ width, height })
        canvas.renderAll()
      }
    }

    const observer = new ResizeObserver(updateSize)
    observer.observe(wrapper)
    updateSize()

    const handleChange = () => {
      notifyCount(canvas.getObjects().length)
      snapshot()
      onChange?.(serializeCanvas(canvas))
    }

    canvas.on('object:added', handleChange)
    canvas.on('object:modified', handleChange)
    canvas.on('object:removed', handleChange)
    canvas.on('path:created', handleChange)
    canvas.on('selection:created', (event) => {
      const target = event.selected?.[0]
      onSelectionChange?.(
        target
          ? { type: target.type, label: target.type === 'textbox' ? target.text : '' }
          : null,
      )
    })
    canvas.on('selection:updated', (event) => {
      const target = event.selected?.[0]
      onSelectionChange?.(
        target
          ? { type: target.type, label: target.type === 'textbox' ? target.text : '' }
          : null,
      )
    })
    canvas.on('selection:cleared', () => onSelectionChange?.(null))

    historyRef.current.stack = [JSON.stringify(canvas.toJSON())]
    historyRef.current.index = 0
    setIsReady(true)
    onReady?.()

    return () => {
      observer.disconnect()
      canvas.dispose()
      canvasRef.current = null
      setIsReady(false)
    }
  }, [notifyCount, onObjectCountChange, onChange, onReady, onSelectionChange, snapshot])

  const addShape = useCallback(
    (type) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const offset = canvas.getObjects().length * 14
      const common = {
        left: 140 + offset,
        top: 120 + offset,
        strokeWidth: 3,
        selectable: true,
        hasControls: true,
      }
      let shape

      if (type === 'rectangle') {
        shape = new fabric.Rect({
          ...common,
          width: 230,
          height: 150,
          rx: 8,
          fill: '#dbeafe',
          stroke: '#2563eb',
        })
      } else if (type === 'circle') {
        shape = new fabric.Circle({
          ...common,
          radius: 95,
          fill: '#fef3c7',
          stroke: '#d97706',
        })
      } else if (type === 'triangle') {
        shape = new fabric.Triangle({
          ...common,
          width: 200,
          height: 180,
          fill: '#ede9fe',
          stroke: '#7c3aed',
        })
      } else {
        return
      }

      canvas.add(shape)
      canvas.setActiveObject(shape)
      canvas.renderAll()
      setDrawingMode(false)
      canvas.isDrawingMode = false
    },
    [],
  )

  const addArrow = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const offset = canvas.getObjects().length * 12
    const line = new fabric.Line([0, 0, 180, 0], {
      stroke: '#0f172a',
      strokeWidth: 4,
      originX: 'left',
      originY: 'center',
    })
    const head = new fabric.Triangle({
      left: 180,
      top: 0,
      width: 18,
      height: 18,
      fill: '#0f172a',
      angle: 90,
      originX: 'center',
      originY: 'center',
    })
    const arrow = new fabric.Group([line, head], {
      left: 160 + offset,
      top: 220 + offset,
    })
    canvas.add(arrow)
    canvas.setActiveObject(arrow)
    canvas.renderAll()
  }, [])

  const addText = useCallback((text = 'Double-click to edit', options = {}) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const offset = canvas.getObjects().length * 10
    const textbox = new fabric.Textbox(text, {
      left: options.x ?? 170 + offset,
      top: options.y ?? 140 + offset,
      width: options.width ?? 280,
      fontSize: options.fontSize ?? 22,
      fill: options.fill ?? '#0f172a',
      fontFamily: 'Arial, Helvetica, sans-serif',
      textAlign: 'center',
      editable: true,
    })
    canvas.add(textbox)
    canvas.setActiveObject(textbox)
    canvas.renderAll()
  }, [])

  const addSvg = useCallback(async (svg, options = {}) => {
    const canvas = canvasRef.current
    if (!canvas || !svg) return null
    const parsed = await fabric.loadSVGFromString(svg)
    if (!parsed?.objects?.length) return null
    const group = fabric.util.groupSVGElements(parsed.objects, parsed.options)
    const availableWidth = canvas.getWidth() * (options.widthRatio ?? 0.92)
    const availableHeight = canvas.getHeight() * (options.heightRatio ?? 0.9)
    const scale = Math.min(
      availableWidth / Math.max(group.width, 1),
      availableHeight / Math.max(group.height, 1),
      1.1,
    )
    group.scale(scale)
    group.set({
      left: (canvas.getWidth() - group.width * scale) / 2,
      top: (canvas.getHeight() - group.height * scale) / 2,
    })
    canvas.add(group)
    canvas.setActiveObject(group)
    canvas.renderAll()
    return group
  }, [])

  const addImage = useCallback(async (url, options = {}) => {
    const canvas = canvasRef.current
    if (!canvas || !url) return null
    try {
      const image = await fabric.FabricImage.fromURL(imageProxyUrl(url), {
        crossOrigin: 'anonymous',
      })
      const availableWidth = canvas.getWidth() * (options.widthRatio ?? 0.82)
      const availableHeight = canvas.getHeight() * (options.heightRatio ?? 0.82)
      const scale = Math.min(
        availableWidth / Math.max(image.width, 1),
        availableHeight / Math.max(image.height, 1),
        1,
      )
      image.scale(scale)
      image.set({
        left: (canvas.getWidth() - image.width * scale) / 2,
        top: (canvas.getHeight() - image.height * scale) / 2,
      })
      canvas.add(image)
      canvas.setActiveObject(image)
      canvas.renderAll()
      return image
    } catch {
      return null
    }
  }, [])

  const addImageFile = useCallback((file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = async () => {
      const canvas = canvasRef.current
      if (!canvas || !reader.result) return
      try {
        const image = await fabric.FabricImage.fromURL(String(reader.result))
        const scale = Math.min(
          (canvas.getWidth() * 0.65) / Math.max(image.width, 1),
          (canvas.getHeight() * 0.65) / Math.max(image.height, 1),
          1,
        )
        image.scale(scale)
        image.set({
          left: (canvas.getWidth() - image.width * scale) / 2,
          top: (canvas.getHeight() - image.height * scale) / 2,
        })
        canvas.add(image)
        canvas.setActiveObject(image)
        canvas.renderAll()
      } catch {
        // Ignore unreadable image files.
      }
    }
    reader.readAsDataURL(file)
  }, [])

  const deleteSelected = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const objects = canvas.getActiveObjects()
    objects.forEach((object) => canvas.remove(object))
    canvas.discardActiveObject()
    canvas.renderAll()
  }, [])

  const removeLast = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const objects = canvas.getObjects()
    if (objects.length === 0) return
    canvas.remove(objects[objects.length - 1])
    canvas.discardActiveObject()
    canvas.renderAll()
  }, [])

  const duplicateSelected = useCallback(async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const active = canvas.getActiveObject()
    if (!active) return
    const clone = await active.clone()
    clone.set({ left: (active.left || 0) + 26, top: (active.top || 0) + 26 })
    canvas.add(clone)
    canvas.setActiveObject(clone)
    canvas.renderAll()
  }, [])

  const undo = useCallback(async () => {
    const history = historyRef.current
    if (history.index <= 0) return
    history.index -= 1
    await restore(history.stack[history.index])
  }, [restore])

  const redo = useCallback(async () => {
    const history = historyRef.current
    if (history.index >= history.stack.length - 1) return
    history.index += 1
    await restore(history.stack[history.index])
  }, [restore])

  const clear = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.clear()
    canvas.backgroundColor = WHITEBOARD_BG
    canvas.renderAll()
    notifyCount(0)
  }, [notifyCount])

  const setDrawing = useCallback((enabled) => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.isDrawingMode = enabled
    if (enabled && canvas.freeDrawingBrush) {
      canvas.freeDrawingBrush.color = '#7c3aed'
      canvas.freeDrawingBrush.width = 3
    }
    setDrawingMode(enabled)
  }, [])

  const moveActive = useCallback((dx, dy) => {
    const canvas = canvasRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    active.set({ left: (active.left || 0) + dx, top: (active.top || 0) + dy })
    active.setCoords()
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  const scaleActive = useCallback((factor) => {
    const canvas = canvasRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    active.scaleX = (active.scaleX || 1) * factor
    active.scaleY = (active.scaleY || 1) * factor
    active.setCoords()
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  const rotateActive = useCallback((degrees) => {
    const canvas = canvasRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    active.rotate((active.angle || 0) + degrees)
    active.setCoords()
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  const setActiveColor = useCallback((color) => {
    const canvas = canvasRef.current
    const active = canvas?.getActiveObject()
    if (!canvas || !active) return
    active.set('fill', color)
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  const setActiveVisible = useCallback((visible) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const target = canvas.getActiveObject() || canvas.getObjects().at(-1)
    if (!target) return
    target.set({ visible })
    target.setCoords()
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  const resetActive = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const target = canvas.getActiveObject() || canvas.getObjects().at(-1)
    if (!target) return
    target.set({
      left: (canvas.getWidth() - target.getScaledWidth()) / 2,
      top: (canvas.getHeight() - target.getScaledHeight()) / 2,
      angle: 0,
    })
    target.setCoords()
    canvas.renderAll()
    snapshot()
  }, [snapshot])

  useImperativeHandle(
    ref,
    () => ({
      addSvg,
      addImage,
      addImageFile,
      addShape,
      addArrow,
      addText,
      deleteSelected,
      removeLast,
      removeObject: (object) => {
        const canvas = canvasRef.current
        if (!canvas || !object) return
        canvas.remove(object)
        canvas.discardActiveObject()
        canvas.renderAll()
      },
      duplicateSelected,
      undo,
      redo,
      clear,
      setDrawing,
      moveActive,
      scaleActive,
      rotateActive,
      setActiveColor,
      setActiveVisible,
      resetActive,
      getJSON: () => {
        const canvas = canvasRef.current
        return canvas ? serializeCanvas(canvas) : null
      },
      loadJSON: async (json) => {
        if (!json) return
        await restore(json)
      },
      exportPNG: () => exportCanvasPNG(canvasRef.current, filename),
      exportPDF: () => exportCanvasPDF(canvasRef.current, filename),
      downloadCurrentSvg: (svg) => downloadSvg(svg, filename),
      getCanvas: () => canvasRef.current,
    }),
    [
      addArrow,
      addImage,
      addImageFile,
      addShape,
      addSvg,
      addText,
      clear,
      deleteSelected,
      duplicateSelected,
      filename,
      moveActive,
      redo,
      removeLast,
      restore,
      resetActive,
      rotateActive,
      scaleActive,
      setActiveColor,
      setActiveVisible,
      setDrawing,
      undo,
    ],
  )

  return (
    <div className={`os-whiteboard ${className}`}>
      <div className="os-whiteboard-canvas-wrap" ref={wrapRef}>
        <canvas ref={canvasElementRef} />
        {!hasObjects && isReady && (
          <div className="os-whiteboard-empty">
            <div className="os-whiteboard-empty-icon">
              <Pencil size={24} />
            </div>
            <strong>Your visual canvas is ready</strong>
            <span>
              Ask the assistant, use a quick visual, or draw with the toolbar.
            </span>
          </div>
        )}
      </div>

      <div className="os-whiteboard-toolbar">
        <div className="os-tool-group">
          <button
            type="button"
            className="os-tool-btn"
            title="Select and move"
            onClick={() => setDrawing(false)}
          >
            <MousePointer2 size={17} /> <span>Select</span>
          </button>
          <button
            type="button"
            className={`os-tool-btn ${drawingMode ? 'active' : ''}`}
            title="Freehand draw"
            onClick={() => setDrawing(!drawingMode)}
          >
            <Pencil size={17} /> <span>Draw</span>
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add text"
            onClick={() => addText()}
          >
            <Type size={17} /> <span>Text</span>
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add rectangle"
            onClick={() => addShape('rectangle')}
          >
            <Square size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add circle"
            onClick={() => addShape('circle')}
          >
            <Circle size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add triangle"
            onClick={() => addShape('triangle')}
          >
            <Triangle size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add arrow"
            onClick={addArrow}
          >
            <ArrowRight size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Add image file"
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageIcon size={17} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              addImageFile(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>

        <div className="os-tool-group">
          <button type="button" className="os-tool-btn" title="Undo" onClick={undo}>
            <Undo2 size={17} />
          </button>
          <button type="button" className="os-tool-btn" title="Redo" onClick={redo}>
            <Redo2 size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Duplicate selected"
            onClick={duplicateSelected}
          >
            <Copy size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Rotate selected"
            onClick={() => rotateActive(15)}
          >
            <RotateCw size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn danger"
            title="Delete selected"
            onClick={deleteSelected}
          >
            <Trash2 size={17} />
          </button>
          <button
            type="button"
            className="os-tool-btn danger"
            title="Clear canvas"
            onClick={clear}
          >
            <Eraser size={17} />
          </button>
        </div>

        <div className="os-tool-group">
          <button
            type="button"
            className="os-tool-btn"
            title="Export PNG"
            onClick={() => exportCanvasPNG(canvasRef.current, filename)}
          >
            <Download size={17} /> <span>PNG</span>
          </button>
          <button
            type="button"
            className="os-tool-btn"
            title="Export PDF"
            onClick={() => exportCanvasPDF(canvasRef.current, filename)}
          >
            <FileText size={17} /> <span>PDF</span>
          </button>
        </div>
      </div>
    </div>
  )
})

export default Whiteboard
