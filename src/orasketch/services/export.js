import { jsPDF } from 'jspdf'

export function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export function exportCanvasPNG(canvas, filename = 'orasketch-whiteboard') {
  if (!canvas) return
  const dataUrl = canvas.toDataURL({ format: 'png', multiplier: 2 })
  downloadDataUrl(dataUrl, `${filename}.png`)
}

export function exportCanvasPDF(canvas, filename = 'orasketch-whiteboard') {
  if (!canvas) return
  const width = canvas.getWidth()
  const height = canvas.getHeight()
  const dataUrl = canvas.toDataURL({ format: 'jpeg', quality: 0.95, multiplier: 2 })
  const pdf = new jsPDF({
    orientation: width >= height ? 'landscape' : 'portrait',
    unit: 'px',
    format: [width, height],
    hotfixes: ['px_scaling'],
    compress: true,
  })
  pdf.addImage(dataUrl, 'JPEG', 0, 0, width, height)
  pdf.save(`${filename}.pdf`)
}

export function downloadSvg(svg, filename = 'orasketch-diagram') {
  if (!svg) return
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(url, `${filename}.svg`)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadJSON(data, filename = 'orasketch-data') {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(url, `${filename}.json`)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
