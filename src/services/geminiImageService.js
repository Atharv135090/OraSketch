/**
 * Legacy Voice Canvas image service.
 *
 * Image retrieval and any Gemini enrichment now happen in the OraSketch
 * backend, so no API key is bundled into the frontend.
 */
import { imageProxyUrl, searchImages } from '../orasketch/services/api'

export async function fetchImagesWithGemini(keyword) {
  const cleanKeyword = (keyword || 'solar system').trim()
  try {
    const data = await searchImages(cleanKeyword, 6)
    const images = Array.isArray(data.images) ? data.images : []
    return images.slice(0, 3).map((image, index) => ({
      id: image.id || `visual-${index}`,
      url: imageProxyUrl(image.url),
      sourceUrl: image.url,
      title: image.title || cleanKeyword,
      description: image.description || '',
      source: image.source || 'Wikimedia',
    }))
  } catch (error) {
    console.warn('OraSketch image search failed:', error)
    return []
  }
}
