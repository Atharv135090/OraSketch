import { createRoot } from 'react-dom/client'
import ThreeDVisual from './orasketch/components/ThreeDVisual'

const params = new URLSearchParams(window.location.search)
const model = params.get('model') || 'heart'

createRoot(document.getElementById('root')).render(
  <div className="frame">
    <ThreeDVisual model={model} compact initialAutoRotate={false} />
  </div>,
)
