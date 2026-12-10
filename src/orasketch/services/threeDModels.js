import {
  MODEL_ASSETS,
  find3DModelRequest,
  getModelAsset,
  assetSummary,
} from './assetRegistry'

/**
 * Backwards-compatible 3D model catalogue consumed by the renderer, local
 * command resolver and student viewer. Metadata lives in assetRegistry.js.
 */
export const THREE_D_MODELS = Object.fromEntries(
  MODEL_ASSETS.map((asset) => [
    asset.id,
    {
      id: asset.id,
      title: asset.title,
      labels: asset.labels,
      aliases: asset.aliases,
      renderer: asset.renderer,
      modelPath: asset.modelPath,
      maxSize: asset.maxSize,
      rotation: asset.rotation,
      camera: asset.camera,
      materialMode: asset.materialMode || '',
      source: asset.source,
      interactions: asset.interactions,
      fallback: asset.fallback,
      assetSummary: assetSummary(asset),
    },
  ]),
)

export function detect3DModel(text) {
  return find3DModelRequest(text)
}

export function modelById(id) {
  return THREE_D_MODELS[id] || THREE_D_MODELS.cube || getModelAsset('cube')
}
