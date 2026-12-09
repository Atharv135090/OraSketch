import { useRef, useState } from 'react'
import {
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  PenTool,
  Plus,
  Sparkles,
} from 'lucide-react'
import Whiteboard from '../components/Whiteboard'
import { generateSvg, imageProxyUrl, searchImages } from '../services/api'

const QUICK_TOPICS = [
  'square',
  'rectangle',
  'circle',
  'triangle',
  'human heart',
  'human brain',
  'photosynthesis',
  'water cycle',
  'solar system',
  'atom',
]

export default function WhiteboardPage() {
  const boardRef = useRef(null)
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(false)
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const addDiagram = async (value) => {
    const clean = (value || topic).trim()
    if (!clean) return
    setLoading(true)
    setError('')
    try {
      const data = await generateSvg({
        topic: clean,
        labels: [],
        visualType: 'DIAGRAM',
        intent: 'GENERATE_DIAGRAM',
      })
      await boardRef.current?.addSvg(data.svg)
      setStatus(`Added ${data.topic} diagram`)
      setImages([])
    } catch (diagramError) {
      setError(diagramError.message)
    } finally {
      setLoading(false)
    }
  }

  const findImages = async (value) => {
    const clean = (value || topic).trim()
    if (!clean) return
    setLoading(true)
    setError('')
    try {
      const data = await searchImages(clean, 6)
      setImages(data.images || [])
      if (!data.images?.length) setError(`No images found for "${clean}".`)
    } catch (imageError) {
      setError(imageError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="os-page os-whiteboard-page">
      <header className="os-page-header">
        <div>
          <span className="os-eyebrow">
            <PenTool size={13} /> Interactive whiteboard
          </span>
          <h1>Build a visual lesson</h1>
          <p>
            Generate an editable SVG, retrieve a reference image, then draw,
            move, resize, rotate, duplicate, and export.
          </p>
        </div>
        <button
          type="button"
          className="os-btn os-btn-primary"
          onClick={() => addDiagram(topic)}
          disabled={loading || !topic.trim()}
        >
          {loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
          Generate diagram
        </button>
      </header>

      <section className="os-quick-visual-bar">
        <form
          className="os-quick-visual-form"
          onSubmit={(event) => {
            event.preventDefault()
            addDiagram(topic)
          }}
        >
          <label htmlFor="os-quick-topic">Visual topic</label>
          <input
            id="os-quick-topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="e.g. square, human heart, photosynthesis"
          />
        </form>
        <div className="os-quick-actions">
          <button
            type="button"
            className="os-btn os-btn-ghost os-btn-sm"
            onClick={() => addDiagram(topic)}
            disabled={loading || !topic.trim()}
          >
            <Plus size={14} /> Add SVG
          </button>
          <button
            type="button"
            className="os-btn os-btn-ghost os-btn-sm"
            onClick={() => findImages(topic)}
            disabled={loading || !topic.trim()}
          >
            <ImageIcon size={14} /> Find images
          </button>
        </div>
      </section>

      <div className="os-quick-chips">
        {QUICK_TOPICS.map((item) => (
          <button
            type="button"
            key={item}
            className="os-chip"
            onClick={() => {
              setTopic(item)
              addDiagram(item)
            }}
            disabled={loading}
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <div className="os-page-alert">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}
      {status && <div className="os-toast inline">{status}</div>}

      {images.length > 0 && (
        <section className="os-whiteboard-images">
          {images.map((image) => (
            <button
              type="button"
              key={image.id || image.url}
              className="os-whiteboard-image-card"
              onClick={async () => {
                await boardRef.current?.addImage(image.url)
                setStatus(`Added ${image.title}`)
              }}
            >
              <img src={imageProxyUrl(image.url)} alt={image.title} loading="lazy" />
              <span>{image.title}</span>
            </button>
          ))}
        </section>
      )}

      <Whiteboard
        ref={boardRef}
        filename="orasketch-whiteboard"
        className="os-whiteboard-full"
      />
    </div>
  )
}
