import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import { Maximize2, Pause, Play, Sun } from 'lucide-react'

const MODEL_CAMERAS = {
  heart: {
    position: [0, 0.15, 4.6],
    target: [0, 0, 0],
    minDistance: 2.6,
    maxDistance: 8,
  },
  brain: {
    position: [0, 0.45, 4.7],
    target: [0, 0, 0],
    minDistance: 2.6,
    maxDistance: 8,
  },
  solar: {
    position: [0, 4.6, 6.6],
    target: [0, 0, 0],
    minDistance: 4.2,
    maxDistance: 12,
  },
  cube: {
    position: [3.1, 2.2, 4.2],
    target: [0, 0, 0],
    minDistance: 2.6,
    maxDistance: 9,
  },
}

const DEFAULT_CAMERA = MODEL_CAMERAS.cube

function HeartModel() {
  const geometry = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0, 0.62)
    shape.bezierCurveTo(0.08, 0.9, 0.36, 1.12, 0.68, 1.1)
    shape.bezierCurveTo(1.12, 1.07, 1.32, 0.62, 1.12, 0.24)
    shape.bezierCurveTo(0.93, -0.13, 0.42, -0.52, 0, -0.96)
    shape.bezierCurveTo(-0.42, -0.52, -0.93, -0.13, -1.12, 0.24)
    shape.bezierCurveTo(-1.32, 0.62, -1.12, 1.07, -0.68, 1.1)
    shape.bezierCurveTo(-0.36, 1.12, -0.08, 0.9, 0, 0.62)

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.54,
      bevelEnabled: true,
      bevelSegments: 12,
      bevelSize: 0.11,
      bevelThickness: 0.13,
      curveSegments: 36,
      steps: 1,
    })
    geo.center()
    geo.rotateX(-0.1)
    return geo
  }, [])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group rotation={[0, 0.25, 0]}>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color="#e11d48"
          roughness={0.3}
          metalness={0.12}
          clearcoat={0.85}
          clearcoatRoughness={0.25}
        />
      </mesh>
      <mesh geometry={geometry} scale={1.01}>
        <meshBasicMaterial color="#fb7185" wireframe transparent opacity={0.14} />
      </mesh>
    </group>
  )
}

function BrainModel() {
  const geometry = useMemo(() => {
    const geo = new THREE.IcosahedronGeometry(1, 6)
    const position = geo.attributes.position
    const vertex = new THREE.Vector3()
    for (let index = 0; index < position.count; index += 1) {
      vertex.fromBufferAttribute(position, index)
      const primary =
        Math.sin(vertex.x * 6.4 + 0.6) *
        Math.cos(vertex.y * 5.7) *
        Math.sin(vertex.z * 6.9)
      const secondary =
        Math.sin(vertex.x * 12.5 + 2.1) * Math.cos(vertex.z * 11.3)
      vertex.multiplyScalar(1 + primary * 0.055 + secondary * 0.025)
      position.setXYZ(index, vertex.x, vertex.y, vertex.z)
    }
    geo.computeVertexNormals()
    return geo
  }, [])

  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <group rotation={[0.2, 0, 0]}>
      <mesh
        geometry={geometry}
        position={[-0.4, 0.06, 0]}
        scale={[0.67, 0.58, 0.9]}
      >
        <meshPhysicalMaterial
          color="#eaa2bb"
          roughness={0.58}
          clearcoat={0.22}
          clearcoatRoughness={0.5}
        />
      </mesh>
      <mesh
        geometry={geometry}
        position={[0.4, 0.06, 0]}
        scale={[0.67, 0.58, 0.9]}
      >
        <meshPhysicalMaterial
          color="#eaa2bb"
          roughness={0.58}
          clearcoat={0.22}
          clearcoatRoughness={0.5}
        />
      </mesh>
      <mesh position={[0, -0.37, -0.46]} scale={[0.52, 0.3, 0.4]}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshStandardMaterial color="#cf7d9a" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.56, 0.02]} rotation={[0.22, 0, 0]}>
        <cylinderGeometry args={[0.15, 0.23, 0.56, 18]} />
        <meshStandardMaterial color="#c9829b" roughness={0.72} />
      </mesh>
    </group>
  )
}

const PLANETS = [
  { radius: 1.18, size: 0.08, color: '#cbd5e1', speed: 1.7, offset: 0.4 },
  { radius: 1.46, size: 0.12, color: '#fbbf24', speed: 1.28, offset: 2.1 },
  { radius: 1.78, size: 0.14, color: '#38bdf8', speed: 1.02, offset: 4.2 },
  { radius: 2.1, size: 0.11, color: '#fb7185', speed: 0.82, offset: 1.1 },
  { radius: 2.48, size: 0.22, color: '#f59e0b', speed: 0.52, offset: 3.4 },
]

function Planet({ planet }) {
  const meshRef = useRef(null)

  useFrame(({ clock }) => {
    if (!meshRef.current) return
    const angle = clock.getElapsedTime() * planet.speed + planet.offset
    meshRef.current.position.set(
      Math.cos(angle) * planet.radius,
      0,
      Math.sin(angle) * planet.radius,
    )
  })

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[planet.size, 28, 20]} />
      <meshStandardMaterial
        color={planet.color}
        roughness={0.55}
        metalness={0.05}
      />
    </mesh>
  )
}

function SolarSystemModel() {
  return (
    <group rotation={[0, 0.2, 0]} scale={0.94}>
      <mesh>
        <sphereGeometry args={[0.52, 40, 30]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#f59e0b"
          emissiveIntensity={2.1}
          roughness={0.35}
        />
      </mesh>
      <pointLight color="#fbbf24" intensity={5} distance={9} />
      {PLANETS.map((planet) => (
        <mesh
          key={`orbit-${planet.radius}`}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[planet.radius - 0.006, planet.radius + 0.006, 96]} />
          <meshBasicMaterial
            color="#94a3b8"
            transparent
            opacity={0.35}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {PLANETS.map((planet) => (
        <Planet key={`planet-${planet.radius}`} planet={planet} />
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
  if (model === 'heart') return <HeartModel />
  if (model === 'brain') return <BrainModel />
  if (model === 'solar') return <SolarSystemModel />
  return <CubeModel />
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
    }),
    [apply, camera, config, controlsRef],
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

  const emitState = useCallback(() => {
    const rotation = groupRef.current?.rotation
    onStateChange?.({
      autoRotate: spinning,
      lightIntensity: light,
      rotation: rotation
        ? [rotation.x, rotation.y, rotation.z].map((value) =>
            Number(value.toFixed(4)),
          )
        : [0, 0, 0],
    })
  }, [light, onStateChange, spinning])

  useEffect(() => {
    emitState()
  }, [emitState])

  const resetView = useCallback(() => {
    if (groupRef.current) groupRef.current.rotation.set(0, 0, 0)
    rigRef.current?.reset()
    setSpinning(false)
    onStateChange?.({
      autoRotate: false,
      lightIntensity: light,
      rotation: [0, 0, 0],
    })
  }, [light, onStateChange])

  const toggleSpin = useCallback(() => {
    setSpinning((current) => {
      const next = !current
      const rotation = groupRef.current?.rotation
      onStateChange?.({
        autoRotate: next,
        lightIntensity: light,
        rotation: rotation
          ? [rotation.x, rotation.y, rotation.z]
          : [0, 0, 0],
      })
      return next
    })
  }, [light, onStateChange])

  const cycleLight = useCallback(() => {
    setLight((current) => {
      const next = current >= 1.4 ? 0.65 : current >= 0.9 ? 1.45 : 1
      const rotation = groupRef.current?.rotation
      onStateChange?.({
        autoRotate: spinning,
        lightIntensity: next,
        rotation: rotation ? [rotation.x, rotation.y, rotation.z] : [0, 0, 0],
      })
      return next
    })
  }, [onStateChange, spinning])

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
      getState: () => ({
        autoRotate: spinning,
        lightIntensity: light,
        rotation: groupRef.current
          ? [
              groupRef.current.rotation.x,
              groupRef.current.rotation.y,
              groupRef.current.rotation.z,
            ]
          : [0, 0, 0],
      }),
    }),
    [emitState, light, resetView, spinning, toggleSpin],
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
          <SpinGroup spinning={spinning}>{modelNode(model)}</SpinGroup>
        </group>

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
