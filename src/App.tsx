import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import './App.css'

const CANVAS_SIZE = 112
const TONES = ['#000000', '#404040', '#7f7f7f', '#bfbfbf', '#ffffff'] as const

const SHAPES = [
  { id: 'cube', label: 'Cube' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'cylinder', label: 'Cylinder' },
  { id: 'cone', label: 'Cone' },
  { id: 'pyramid', label: 'Pyramid' },
] as const

type ShapeId = (typeof SHAPES)[number]['id']

type LightSettings = {
  x: number
  y: number
  depth: number
}

type ThreeRuntime = {
  camera: THREE.OrthographicCamera
  directionalLight: THREE.DirectionalLight
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  shadowPlane: THREE.Mesh<THREE.PlaneGeometry, THREE.ShadowMaterial>
  shapeGroup: THREE.Group | null
  shapeId: ShapeId | null
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const runtimeRef = useRef<ThreeRuntime | null>(null)
  const [shape, setShape] = useState<ShapeId>('cube')
  const [light, setLight] = useState<LightSettings>({
    x: -0.55,
    y: 0.62,
    depth: 0.82,
  })
  const [showShadow, setShowShadow] = useState(true)
  const { x: lightX, y: lightY, depth: lightDepth } = light

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const runtime = createThreeRuntime(canvas)
    runtimeRef.current = runtime

    return () => {
      runtimeRef.current = null
      disposeThreeRuntime(runtime)
    }
  }, [])

  useEffect(() => {
    const runtime = runtimeRef.current
    if (!runtime) return

    renderThreeReference(runtime, shape, { x: lightX, y: lightY, depth: lightDepth }, showShadow)
  }, [shape, lightX, lightY, lightDepth, showShadow])

  function updateLightPosition(nextLight: Partial<LightSettings>) {
    setLight((currentLight) => {
      const updatedLight = {
        ...currentLight,
        ...nextLight,
      }

      if (
        updatedLight.x === currentLight.x &&
        updatedLight.y === currentLight.y &&
        updatedLight.depth === currentLight.depth
      ) {
        return currentLight
      }

      return updatedLight
    })
  }

  function updateLightFromPointer(event: React.PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    const nextX = ((event.clientX - bounds.left) / bounds.width) * 2 - 1
    const nextY = 1 - ((event.clientY - bounds.top) / bounds.height) * 2

    updateLightPosition({
      x: clamp(nextX, -1, 1),
      y: clamp(nextY, -1, 1),
    })
  }

  return (
    <main className="app-shell">
      <section className="workbench" aria-label="Pixel shading reference">
        <div className="stage-panel">
          <div className="stage-header">
            <div>
              <p className="eyebrow">Five-tone study</p>
              <h1>Pixel Shading Reference</h1>
            </div>
            <div className="active-shape">{SHAPES.find((item) => item.id === shape)?.label}</div>
          </div>

          <div className="canvas-frame">
            <canvas
              ref={canvasRef}
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              aria-label={`${shape} rendered with five pixel-art tones`}
            />
          </div>
        </div>

        <aside className="controls-panel" aria-label="Reference controls">
          <section className="control-section" aria-labelledby="shape-heading">
            <h2 id="shape-heading">Shape</h2>
            <div className="shape-tabs" role="tablist" aria-label="Shape">
              {SHAPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={item.id === shape ? 'shape-tab active' : 'shape-tab'}
                  onClick={() => setShape(item.id)}
                  role="tab"
                  aria-selected={item.id === shape}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </section>

          <section className="control-section" aria-labelledby="light-heading">
            <h2 id="light-heading">Light</h2>
            <div
              className="light-pad"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                updateLightFromPointer(event)
              }}
              onPointerMove={(event) => {
                if (event.buttons !== 1) return
                updateLightFromPointer(event)
              }}
            >
              <div className="light-axis horizontal" />
              <div className="light-axis vertical" />
              <div
                className="light-handle"
                style={{
                  left: `${((light.x + 1) / 2) * 100}%`,
                  top: `${((1 - light.y) / 2) * 100}%`,
                }}
              />
            </div>

            <label className="range-control">
              <span>Horizontal</span>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.01"
                value={light.x}
                onChange={(event) => updateLightPosition({ x: Number(event.target.value) })}
              />
            </label>

            <label className="range-control">
              <span>Vertical</span>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.01"
                value={light.y}
                onChange={(event) => updateLightPosition({ y: Number(event.target.value) })}
              />
            </label>

            <label className="range-control">
              <span>Front</span>
              <input
                type="range"
                min="0.2"
                max="1.3"
                step="0.01"
                value={light.depth}
                onChange={(event) => updateLightPosition({ depth: Number(event.target.value) })}
              />
            </label>
          </section>

          <section className="control-section compact" aria-labelledby="shadow-heading">
            <h2 id="shadow-heading">Shadow</h2>
            <label className="toggle-control">
              <input
                type="checkbox"
                checked={showShadow}
                onChange={(event) => setShowShadow(event.target.checked)}
              />
              <span>Cast shadow</span>
            </label>
          </section>

          <section className="control-section compact" aria-labelledby="tones-heading">
            <h2 id="tones-heading">Tones</h2>
            <div className="tone-ramp" aria-label="Tone ramp from white to black">
              {[...TONES].reverse().map((tone) => (
                <span
                  key={tone}
                  className="tone-swatch"
                  style={{ backgroundColor: tone }}
                  title={tone}
                />
              ))}
            </div>
          </section>
        </aside>
      </section>
    </main>
  )
}

function createThreeRuntime(canvas: HTMLCanvasElement): ThreeRuntime {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#dfe9e4')

  const camera = new THREE.OrthographicCamera(-2.35, 2.35, 2.35, -2.35, 0.1, 100)
  camera.position.set(0, 2.15, 4.65)
  camera.lookAt(0, 0, 0)

  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: false,
    canvas,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor('#dfe9e4', 1)
  renderer.setPixelRatio(1)
  renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const directionalLight = new THREE.DirectionalLight('#ffffff', 3.5)
  directionalLight.castShadow = true
  directionalLight.shadow.mapSize.set(512, 512)
  directionalLight.shadow.camera.left = -4
  directionalLight.shadow.camera.right = 4
  directionalLight.shadow.camera.top = 4
  directionalLight.shadow.camera.bottom = -4
  directionalLight.shadow.camera.near = 0.1
  directionalLight.shadow.camera.far = 10
  directionalLight.shadow.bias = -0.001
  directionalLight.target.position.set(0, 0, 0)

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({
      color: '#000000',
      opacity: 0.24,
    }),
  )
  shadowPlane.position.y = -0.78
  shadowPlane.rotation.x = -Math.PI / 2
  shadowPlane.receiveShadow = true

  scene.add(directionalLight, directionalLight.target, shadowPlane)

  return {
    camera,
    directionalLight,
    renderer,
    scene,
    shadowPlane,
    shapeGroup: null,
    shapeId: null,
  }
}

function renderThreeReference(
  runtime: ThreeRuntime,
  shape: ShapeId,
  light: LightSettings,
  showShadow: boolean,
) {
  if (runtime.shapeId !== shape) {
    if (runtime.shapeGroup) {
      runtime.scene.remove(runtime.shapeGroup)
      disposeObject3D(runtime.shapeGroup)
    }

    runtime.shapeGroup = createShapeGroup(shape)
    runtime.shapeId = shape
    runtime.scene.add(runtime.shapeGroup)
  }

  const lightDirection = updateLight(runtime.directionalLight, light)
  updateShapeLighting(runtime.shapeGroup, lightDirection)
  runtime.shadowPlane.visible = showShadow
  runtime.renderer.render(runtime.scene, runtime.camera)
}

function createShapeGroup(shape: ShapeId) {
  const group = new THREE.Group()
  const geometry = createShapeGeometry(shape)
  const material = createFiveToneMaterial()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.castShadow = true
  mesh.receiveShadow = false
  mesh.renderOrder = 1

  const outline = new THREE.Mesh(
    geometry.clone(),
    new THREE.MeshBasicMaterial({
      color: '#000000',
      side: THREE.BackSide,
    }),
  )
  outline.scale.setScalar(shape === 'sphere' ? 1.035 : 1.025)
  outline.renderOrder = 0

  group.add(outline, mesh)

  if (shape !== 'sphere') {
    const edgeThreshold = shape === 'cube' || shape === 'pyramid' ? 1 : 35
    const edgeLines = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, edgeThreshold),
      new THREE.LineBasicMaterial({
        color: '#000000',
      }),
    )
    edgeLines.renderOrder = 2
    group.add(edgeLines)
  }

  if (shape === 'cube' || shape === 'pyramid') {
    group.rotation.y = Math.PI / 4
  }

  return group
}

function createShapeGeometry(shape: ShapeId) {
  switch (shape) {
    case 'cube':
      return new THREE.BoxGeometry(1.35, 1.35, 1.35)
    case 'sphere':
      return new THREE.SphereGeometry(0.78, 64, 32)
    case 'cylinder':
      return new THREE.CylinderGeometry(0.72, 0.72, 1.5, 64)
    case 'cone':
      return new THREE.ConeGeometry(0.82, 1.55, 64)
    case 'pyramid':
      return createPyramidGeometry()
    default:
      return new THREE.BoxGeometry(1.35, 1.35, 1.35)
  }
}

function createPyramidGeometry() {
  const height = 1.5
  const halfSize = 0.82
  const top = height / 2
  const bottom = -height / 2

  const geometry = new THREE.BufferGeometry()
  const vertices = new Float32Array([
    0,
    top,
    0,
    -halfSize,
    bottom,
    halfSize,
    halfSize,
    bottom,
    halfSize,

    0,
    top,
    0,
    halfSize,
    bottom,
    halfSize,
    halfSize,
    bottom,
    -halfSize,

    0,
    top,
    0,
    halfSize,
    bottom,
    -halfSize,
    -halfSize,
    bottom,
    -halfSize,

    0,
    top,
    0,
    -halfSize,
    bottom,
    -halfSize,
    -halfSize,
    bottom,
    halfSize,

    -halfSize,
    bottom,
    halfSize,
    -halfSize,
    bottom,
    -halfSize,
    halfSize,
    bottom,
    -halfSize,

    -halfSize,
    bottom,
    halfSize,
    halfSize,
    bottom,
    -halfSize,
    halfSize,
    bottom,
    halfSize,
  ])

  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()

  return geometry
}

function createFiveToneMaterial() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      lightDirection: {
        value: new THREE.Vector3(-0.4, 0.6, 0.7).normalize(),
      },
    },
    vertexShader: `
      varying vec3 vWorldNormal;

      void main() {
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vWorldNormal;
      uniform vec3 lightDirection;

      vec3 pickTone(float brightness) {
        if (brightness < 0.16) return vec3(0.0);
        if (brightness < 0.36) return vec3(0.25098);
        if (brightness < 0.58) return vec3(0.49804);
        if (brightness < 0.82) return vec3(0.74902);
        return vec3(1.0);
      }

      void main() {
        float diffuse = max(dot(normalize(vWorldNormal), normalize(lightDirection)), 0.0);
        float brightness = clamp(0.18 + diffuse * 0.82, 0.0, 1.0);
        gl_FragColor = vec4(pickTone(brightness), 1.0);
      }
    `,
  })

  material.polygonOffset = true
  material.polygonOffsetFactor = 1
  material.polygonOffsetUnits = 1

  return material
}

function updateLight(light: THREE.DirectionalLight, settings: LightSettings) {
  light.position.set(settings.x * 3, 2.1 + settings.y * 1.4, 1.6 + settings.depth * 3.1)
  light.target.position.set(0, 0, 0)
  light.target.updateMatrixWorld()

  return light.position.clone().normalize()
}

function updateShapeLighting(shapeGroup: THREE.Group | null, lightDirection: THREE.Vector3) {
  if (!shapeGroup) return

  shapeGroup.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    if (!(child.material instanceof THREE.ShaderMaterial)) return
    if (!child.material.uniforms.lightDirection) return

    child.material.uniforms.lightDirection.value.copy(lightDirection)
  })
}

function disposeThreeRuntime(runtime: ThreeRuntime) {
  if (runtime.shapeGroup) {
    disposeObject3D(runtime.shapeGroup)
  }

  runtime.shadowPlane.geometry.dispose()
  runtime.shadowPlane.material.dispose()
  runtime.renderer.dispose()
}

function disposeObject3D(object: THREE.Object3D) {
  object.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments) {
      child.geometry.dispose()

      if (Array.isArray(child.material)) {
        child.material.forEach((material) => material.dispose())
      } else {
        child.material.dispose()
      }
    }
  })
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default App
