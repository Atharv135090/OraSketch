import {
  forwardRef,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Stars, useGLTF, useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { Maximize2, Pause, Play, Sun } from 'lucide-react'
import { MODEL_ASSETS, getModelAsset } from '../services/assetRegistry'

const MODEL_CAMERAS = Object.fromEntries(
  MODEL_ASSETS.map((asset) => [asset.id, asset.camera]),
)

const DEFAULT_CAMERA = getModelAsset('cube').camera

const BASE = import.meta.env.BASE_URL || '/'

const GLTF_ASSETS = Object.fromEntries(
  MODEL_ASSETS.filter((asset) => asset.renderer === 'gltf').map((asset) => [
    asset.id,
    {
      url: asset.modelPath,
      maxSize: asset.maxSize,
      rotation: asset.rotation,
      materialMode: asset.materialMode || '',
    },
  ]),
)

// The BodyParts3D atlas ships region-segmented materials. Re-tint them to
// tissue tones so it reads as anatomy instead of a rainbow atlas.
const BRAIN_COLORS = {
  'left-frontal': '#d8a893',
  'right-frontal': '#d29f8b',
  'left-parietal': '#cf9a85',
  'right-parietal': '#c99581',
  'left-temporal': '#c68f7b',
  'right-temporal': '#c28a77',
  'left-occipital': '#bf8673',
  'right-occipital': '#ba826f',
  cerebellum: '#b67e6e',
  midbrain: '#c79b84',
  pons: '#c29580',
  medulla: '#b98d78',
  'left-hippocampus': '#d6ad98',
  'right-hippocampus': '#d2a994',
  'left-lateral-ventricle': '#8d5b4f',
  'right-lateral-ventricle': '#8a584c',
  'third-ventricle': '#855347',
  'cerebral-aqueduct': '#7f4e43',
  'fourth-ventricle': '#88564a',
}

function materialKey(node, material) {
  return String(material?.name || node?.name || '')
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
}

function GLTFModel({ variant }) {
  const asset = GLTF_ASSETS[variant]
  const { scene } = useGLTF(asset.url)

  const object = useMemo(() => {
    const clone = scene.clone(true)
    clone.traverse((node) => {
      if (!node.isMesh) return
      node.frustumCulled = false
      node.castShadow = false
      node.receiveShadow = false
      const materials = Array.isArray(node.material) ? node.material : [node.material]
      const prepared = materials.map((material) => {
        if (!material) return material
        const next = material.clone()
        if (asset.materialMode === 'brain') {
          const key = materialKey(node, next)
          next.color?.set(BRAIN_COLORS[key] || '#c99582')
          next.roughness = 0.68
          next.metalness = 0
          if (key.includes('ventricle') || key.includes('aqueduct')) {
            next.color?.set(BRAIN_COLORS[key] || '#855347')
            next.roughness = 0.78
          } else {
            next.flatShading = false
          }
        } else if (asset.materialMode === 'heart') {
          // The heart texture set is photographic; keep the baked albedo and
          // normal map but tame the glTF metalness so tissue does not shine.
          next.metalness = 0.04
          next.roughness = 0.52
          next.envMapIntensity = 0.7
        } else {
          // Car / pen / skeleton assets use baked PBR materials. Keep their
          // authored colours and only tame over-bright metalness.
          if (typeof next.metalness === 'number' && next.metalness > 0.7) {
            next.metalness = 0.55
          }
          if (typeof next.roughness === 'number') {
            next.roughness = Math.max(next.roughness, 0.38)
          }
          next.envMapIntensity = 0.9
        }
        next.needsUpdate = true
        return next
      })
      node.material = Array.isArray(node.material) ? prepared : prepared[0]
    })

    clone.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(clone)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const scale = asset.maxSize / Math.max(size.x, size.y, size.z, 0.0001)
    clone.scale.setScalar(scale)
    clone.position.set(
      -center.x * scale,
      -center.y * scale,
      -center.z * scale,
    )
    return clone
  }, [asset, scene, variant])

  useEffect(
    () => () => {
      object.traverse((node) => {
        if (!node.isMesh) return
        const materials = Array.isArray(node.material)
          ? node.material
          : [node.material]
        materials.forEach((material) => material?.dispose?.())
      })
    },
    [object],
  )

  return (
    <group rotation={asset.rotation}>
      <primitive object={object} />
    </group>
  )
}

useGLTF.preload(GLTF_ASSETS.heart.url)
useGLTF.preload(GLTF_ASSETS.brain.url)
useGLTF.preload(GLTF_ASSETS.skeleton.url)
useGLTF.preload(GLTF_ASSETS.car.url)
useGLTF.preload(GLTF_ASSETS.pen.url)

const PLANETS = [
  {
    name: 'Mercury',
    radius: 1.12,
    size: 0.055,
    speed: 1.55,
    offset: 0.4,
    texture: '2k_mercury.jpg',
  },
  {
    name: 'Venus',
    radius: 1.38,
    size: 0.09,
    speed: 1.18,
    offset: 2.2,
    texture: '2k_venus_surface.jpg',
  },
  {
    name: 'Earth',
    radius: 1.68,
    size: 0.095,
    speed: 0.92,
    offset: 4.1,
    texture: '2k_earth_daymap.jpg',
  },
  {
    name: 'Mars',
    radius: 1.98,
    size: 0.072,
    speed: 0.74,
    offset: 1.2,
    texture: '2k_mars.jpg',
  },
  {
    name: 'Jupiter',
    radius: 2.48,
    size: 0.23,
    speed: 0.4,
    offset: 3.2,
    texture: '2k_jupiter.jpg',
  },
  {
    name: 'Saturn',
    radius: 2.98,
    size: 0.2,
    speed: 0.29,
    offset: 5.1,
    texture: '2k_saturn.jpg',
    ring: true,
  },
  {
    name: 'Uranus',
    radius: 3.42,
    size: 0.145,
    speed: 0.21,
    offset: 0.9,
    texture: '2k_uranus.jpg',
    axialTilt: 1.7,
  },
  {
    name: 'Neptune',
    radius: 3.8,
    size: 0.14,
    speed: 0.16,
    offset: 2.8,
    texture: '2k_neptune.jpg',
  },
]

function usePlanetTexture(file) {
  const texture = useTexture(`${BASE}textures/planets/${file}`)
  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.anisotropy = 8
    texture.needsUpdate = true
  }, [texture])
  return texture
}

function SaturnRing({ radius }) {
  const texture = usePlanetTexture('2k_saturn_ring_alpha.png')
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0.42]}>
      <ringGeometry args={[radius * 1.35, radius * 2.35, 128]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={0.95}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

function Planet({ planet }) {
  const groupRef = useRef(null)
  const meshRef = useRef(null)
  const texture = usePlanetTexture(planet.texture)

  useFrame(({ clock }, delta) => {
    if (!groupRef.current) return
    const angle = clock.getElapsedTime() * planet.speed * 0.35 + planet.offset
    groupRef.current.position.set(
      Math.cos(angle) * planet.radius,
      0,
      Math.sin(angle) * planet.radius,
    )
    if (meshRef.current) {
      meshRef.current.rotation.y += Math.min(delta, 0.05) * 0.8
    }
  })

  return (
    <group ref={groupRef}>
      <mesh ref={meshRef} rotation={[0, 0, planet.axialTilt || 0]}>
        <sphereGeometry args={[planet.size, 48, 32]} />
        <meshStandardMaterial map={texture} roughness={0.82} metalness={0.02} />
      </mesh>
      {planet.ring && <SaturnRing radius={planet.size} />}
    </group>
  )
}

function OrbitLine({ radius }) {
  const geometry = useMemo(() => {
    const points = []
    for (let index = 0; index <= 180; index += 1) {
      const angle = (index / 180) * Math.PI * 2
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius,
        ),
      )
    }
    return new THREE.BufferGeometry().setFromPoints(points)
  }, [radius])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <line geometry={geometry}>
      <lineBasicMaterial
        color="#7dd3fc"
        transparent
        opacity={0.24}
        depthWrite={false}
      />
    </line>
  )
}

function SunGlow() {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 256
    const context = canvas.getContext('2d')
    const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 128)
    gradient.addColorStop(0, 'rgba(255, 241, 176, 0.9)')
    gradient.addColorStop(0.28, 'rgba(251, 191, 36, 0.45)')
    gradient.addColorStop(1, 'rgba(251, 146, 60, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)
    const next = new THREE.CanvasTexture(canvas)
    next.colorSpace = THREE.SRGBColorSpace
    return next
  }, [])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <sprite scale={[3.6, 3.6, 1]}>
      <spriteMaterial
        map={texture}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  )
}

function SolarSystemModel() {
  const sunTexture = usePlanetTexture('2k_sun.jpg')
  return (
    <group rotation={[0, 0.2, 0]} scale={0.94}>
      <mesh>
        <sphereGeometry args={[0.58, 64, 48]} />
        <meshBasicMaterial map={sunTexture} toneMapped={false} />
      </mesh>
      <SunGlow />
      <pointLight color="#fbbf24" intensity={4.5} distance={12} decay={2} />
      {PLANETS.map((planet) => (
        <OrbitLine key={`orbit-${planet.name}`} radius={planet.radius} />
      ))}
      {PLANETS.map((planet) => (
        <Planet key={planet.name} planet={planet} />
      ))}
    </group>
  )
}

function CubeModel() {
  const geometry = useMemo(() => new THREE.BoxGeometry(1.85, 1.85, 1.85), [])
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry), [geometry])

  useEffect(
    () => () => {
      geometry.dispose()
      edges.dispose()
    },
    [edges, geometry],
  )

  return (
    <group rotation={[0.32, 0.58, 0]}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color="#2563eb"
          roughness={0.24}
          metalness={0.35}
          clearcoat={0.9}
          clearcoatRoughness={0.18}
        />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#dbeafe" transparent opacity={0.85} />
      </lineSegments>
    </group>
  )
}

function modelNode(model) {
  if (model === 'solar') return <SolarSystemModel />
  if (model === 'cube' || !GLTF_ASSETS[model]) return <CubeModel />
  return <GLTFModel variant={model} />
}

function CameraRig({ config, controlsRef, rigRef }) {
  const { camera } = useThree()

  const apply = useCallback(() => {
    camera.position.set(...config.position)
    camera.fov = 42
    camera.updateProjectionMatrix()
    if (controlsRef.current) {
      controlsRef.current.target.set(...config.target)
      controlsRef.current.update()
    }
  }, [camera, config, controlsRef])

  useEffect(() => {
    apply()
  }, [apply])

  useImperativeHandle(
    rigRef,
    () => ({
      reset: apply,
      zoom: (factor) => {
        const controls = controlsRef.current
        const target = controls?.target || new THREE.Vector3()
        const direction = camera.position.clone().sub(target)
        const nextLength = THREE.MathUtils.clamp(
          direction.length() * factor,
          config.minDistance,
          config.maxDistance,
        )
        camera.position.copy(target.clone().add(direction.setLength(nextLength)))
        controls?.update()
      },
      getCamera: () => {
        const target = controlsRef.current?.target
        return {
          position: [camera.position.x, camera.position.y, camera.position.z].map(
            roundCameraValue,
          ),
          target: target
            ? [target.x, target.y, target.z].map(roundCameraValue)
            : config.target.map(roundCameraValue),
        }
      },
    }),
    [apply, camera, config, controlsRef],
  )

  return null
}

function roundCameraValue(value) {
  return Number(value.toFixed(3))
}

/**
 * Apply the teacher's orbit/zoom camera without rebuilding the scene when the
 * student receives a new shared model state.
 */
function ViewCameraSync({ viewCamera, controlsRef }) {
  const { camera } = useThree()

  useEffect(() => {
    const position = viewCamera?.position
    const target = viewCamera?.target
    if (!Array.isArray(position) || !Array.isArray(target)) return
    if (
      position.length < 3 ||
      target.length < 3 ||
      !position.slice(0, 3).every(Number.isFinite) ||
      !target.slice(0, 3).every(Number.isFinite)
    ) {
      return
    }
    camera.position.set(position[0], position[1], position[2])
    if (controlsRef.current) {
      controlsRef.current.target.set(target[0], target[1], target[2])
      controlsRef.current.update()
    } else {
      camera.lookAt(target[0], target[1], target[2])
    }
  }, [camera, controlsRef, viewCamera])

  return null
}

/**
 * Report orbit/zoom changes at a gentle rate so the viewer follows the
 * teacher's camera without flooding the signaling socket.
 */
function CameraReporter({ controlsRef, onChange }) {
  const { camera } = useThree()
  const lastSignatureRef = useRef('')
  const signatureRef = useRef('')
  const timerRef = useRef(null)

  const flush = useCallback(() => {
    timerRef.current = null
    if (signatureRef.current === lastSignatureRef.current) return
    lastSignatureRef.current = signatureRef.current
    onChange?.()
  }, [onChange])

  useFrame(() => {
    const target = controlsRef.current?.target
    signatureRef.current = [
      camera.position.x,
      camera.position.y,
      camera.position.z,
      target?.x ?? 0,
      target?.y ?? 0,
      target?.z ?? 0,
    ]
      .map(roundCameraValue)
      .join('|')
    if (signatureRef.current === lastSignatureRef.current) return
    if (!timerRef.current) {
      timerRef.current = window.setTimeout(flush, 140)
    }
  })

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = null
    },
    [],
  )

  return null
}

const ThreeDVisual = forwardRef(function ThreeDVisual(
  {
    model = 'cube',
    className = '',
    initialAutoRotate,
    lightIntensity,
    viewRotation,
    viewCamera,
    onStateChange,
    compact = false,
  },
  ref,
) {
  const groupRef = useRef(null)
  const controlsRef = useRef(null)
  const rigRef = useRef(null)
  const [spinning, setSpinning] = useState(
    typeof initialAutoRotate === 'boolean'
      ? initialAutoRotate
      : model === 'solar',
  )
  const [light, setLight] = useState(
    typeof lightIntensity === 'number' ? lightIntensity : 1,
  )

  const config = MODEL_CAMERAS[model] || DEFAULT_CAMERA

  useEffect(() => {
    if (typeof initialAutoRotate === 'boolean') setSpinning(initialAutoRotate)
  }, [initialAutoRotate])

  useEffect(() => {
    if (typeof lightIntensity === 'number') setLight(lightIntensity)
  }, [lightIntensity])

  useEffect(() => {
    if (!viewRotation || !groupRef.current) return
    groupRef.current.rotation.set(
      viewRotation[0] || 0,
      viewRotation[1] || 0,
      viewRotation[2] || 0,
    )
  }, [viewRotation, model])

  const snapshotState = useCallback(
    (nextSpinning = spinning, nextLight = light) => {
      const rotation = groupRef.current?.rotation
      return {
        autoRotate: nextSpinning,
        lightIntensity: nextLight,
        rotation: rotation
          ? [rotation.x, rotation.y, rotation.z].map((value) =>
              Number(value.toFixed(4)),
            )
          : [0, 0, 0],
        camera: rigRef.current?.getCamera?.() || null,
      }
    },
    [light, spinning],
  )

  const emitState = useCallback(() => {
    onStateChange?.(snapshotState())
  }, [onStateChange, snapshotState])

  useEffect(() => {
    emitState()
  }, [emitState])

  const resetView = useCallback(() => {
    if (groupRef.current) groupRef.current.rotation.set(0, 0, 0)
    rigRef.current?.reset()
    setSpinning(false)
    onStateChange?.(snapshotState(false, light))
  }, [light, onStateChange, snapshotState])

  const toggleSpin = useCallback(() => {
    setSpinning((current) => {
      const next = !current
      onStateChange?.(snapshotState(next, light))
      return next
    })
  }, [light, onStateChange, snapshotState])

  const cycleLight = useCallback(() => {
    setLight((current) => {
      const next = current >= 1.4 ? 0.65 : current >= 0.9 ? 1.45 : 1
      onStateChange?.(snapshotState(spinning, next))
      return next
    })
  }, [onStateChange, snapshotState, spinning])

  useImperativeHandle(
    ref,
    () => ({
      rotateModel: (x = 0, y = 0.65) => {
        if (!groupRef.current) return
        groupRef.current.rotation.x += x
        groupRef.current.rotation.y += y
        emitState()
      },
      zoomModel: (factor = 1.2) => {
        rigRef.current?.zoom(factor)
      },
      resetModel: resetView,
      toggleAutoRotate: toggleSpin,
      getState: () => snapshotState(),
    }),
    [emitState, resetView, snapshotState, toggleSpin],
  )

  const lightLabel =
    light >= 1.4 ? 'Bright lighting' : light >= 0.9 ? 'Studio lighting' : 'Soft lighting'

  return (
    <div
      className={`os-3d-visual ${compact ? 'is-compact' : ''} ${className}`}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <Canvas
        className="os-3d-canvas"
        dpr={[1, 1.8]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ position: config.position, fov: 42, near: 0.1, far: 100 }}
        style={{ background: 'transparent' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0)
        }}
      >
        <ambientLight intensity={0.62} />
        <hemisphereLight args={['#e0f2fe', '#0f172a', 0.35]} />
        <directionalLight
          position={[4, 6, 5]}
          intensity={1.9 * light}
          color="#fff7ed"
        />
        <directionalLight
          position={[-5, -2, -4]}
          intensity={0.72 * light}
          color="#93c5fd"
        />
        <pointLight position={[0, 1, 4]} intensity={0.55 * light} />

        <group ref={groupRef}>
          <Suspense fallback={null}>
            <SpinGroup spinning={spinning}>{modelNode(model)}</SpinGroup>
          </Suspense>
        </group>

        {model === 'solar' && (
          <Stars
            radius={80}
            depth={50}
            count={1600}
            factor={2.6}
            saturation={0}
            fade
            speed={0.4}
          />
        )}

        <OrbitControls
          ref={controlsRef}
          makeDefault
          enablePan={false}
          enableDamping
          dampingFactor={0.09}
          rotateSpeed={0.82}
          zoomSpeed={0.9}
          minDistance={config.minDistance}
          maxDistance={config.maxDistance}
        />
        <CameraRig
          config={config}
          controlsRef={controlsRef}
          rigRef={rigRef}
        />
        <ViewCameraSync viewCamera={viewCamera} controlsRef={controlsRef} />
        <CameraReporter controlsRef={controlsRef} onChange={emitState} />
      </Canvas>

      <div className="os-3d-toolbar">
        <button
          type="button"
          className="os-3d-btn"
          onClick={resetView}
          title="Reset view"
          aria-label="Reset 3D view"
        >
          <Maximize2 size={13} />
        </button>
        <button
          type="button"
          className={`os-3d-btn ${spinning ? 'active' : ''}`}
          onClick={toggleSpin}
          title={spinning ? 'Pause rotation' : 'Auto-rotate model'}
          aria-label={spinning ? 'Pause rotation' : 'Auto-rotate model'}
        >
          {spinning ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button
          type="button"
          className="os-3d-btn"
          onClick={cycleLight}
          title={lightLabel}
          aria-label={lightLabel}
        >
          <Sun size={13} />
        </button>
        {!compact && (
          <span className="os-3d-hint">Drag to rotate · Scroll or pinch to zoom</span>
        )}
      </div>
    </div>
  )
})

function SpinGroup({ spinning, children }) {
  const ref = useRef(null)

  useFrame((_, delta) => {
    if (spinning && ref.current) {
      ref.current.rotation.y += Math.min(delta, 0.05) * 0.5
    }
  })

  return <group ref={ref}>{children}</group>
}

export default ThreeDVisual
