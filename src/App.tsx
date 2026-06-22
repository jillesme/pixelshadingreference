import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import './App.css'

const CANVAS_SIZE = 64
const CAMERA_SIZE = 2.5
const CUBE_SIZE = 1.25
const PYRAMID_HEIGHT = 1.38
const PYRAMID_HALF_SIZE = 0.79
const TONES = ['#000000', '#404040', '#7f7f7f', '#bfbfbf', '#ffffff'] as const

const SHAPES = [
  { id: 'cube', label: 'Cube', background: '#c5a3b7' },
  { id: 'sphere', label: 'Sphere', background: '#bbb0c2' },
  { id: 'cylinder', label: 'Cylinder', background: '#ada1c9' },
  { id: 'cone', label: 'Cone', background: '#a6bbca' },
  { id: 'pyramid', label: 'Pyramid', background: '#c6cca5' },
] as const

type ShapeId = (typeof SHAPES)[number]['id']

type LightSettings = {
  x: number
  y: number
  depth: number
}

type ThreeRuntime = {
  camera: THREE.OrthographicCamera
  outputContext: CanvasRenderingContext2D
  pixelBuffer: Uint8Array
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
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

    renderThreeReference(runtime, shape, { x: lightX, y: lightY, depth: lightDepth })
  }, [shape, lightX, lightY, lightDepth])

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
  const outputContext = canvas.getContext('2d')
  if (!outputContext) {
    throw new Error('Could not create 2D canvas context')
  }
  outputContext.imageSmoothingEnabled = false

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(getShapeBackground('cube'))

  const camera = new THREE.OrthographicCamera(
    -CAMERA_SIZE / 2,
    CAMERA_SIZE / 2,
    CAMERA_SIZE / 2,
    -CAMERA_SIZE / 2,
    0.1,
    100,
  )
  camera.position.set(0, 2.15, 4.65)
  camera.lookAt(0, 0, 0)

  const renderCanvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({
    alpha: false,
    antialias: false,
    canvas: renderCanvas,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(getShapeBackground('cube'), 1)
  renderer.setPixelRatio(1)
  renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false)
  renderer.outputColorSpace = THREE.SRGBColorSpace

  return {
    camera,
    outputContext,
    pixelBuffer: new Uint8Array(CANVAS_SIZE * CANVAS_SIZE * 4),
    renderer,
    scene,
    shapeGroup: null,
    shapeId: null,
  }
}

function renderThreeReference(
  runtime: ThreeRuntime,
  shape: ShapeId,
  light: LightSettings,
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

  const background = getShapeBackground(shape)
  runtime.scene.background = new THREE.Color(background)
  runtime.renderer.setClearColor(background, 1)

  const lightDirection = getLightDirection(light)
  updateShapeLighting(runtime.shapeGroup, lightDirection)
  runtime.renderer.render(runtime.scene, runtime.camera)
  copyRenderToOutput(runtime, shape)
}

function createShapeGroup(shape: ShapeId) {
  const group = new THREE.Group()
  const geometry = createShapeGeometry(shape)
  const material = createFiveToneMaterial()
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = 1

  group.add(mesh)

  if (shape !== 'sphere' && shape !== 'cone') {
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

  if (shape === 'cone' || shape === 'pyramid') {
    group.position.y = 0.18
  }

  return group
}

function createShapeGeometry(shape: ShapeId) {
  switch (shape) {
    case 'cube':
      return new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE)
    case 'sphere':
      return new THREE.SphereGeometry(0.92, 48, 24)
    case 'cylinder':
      return new THREE.CylinderGeometry(0.76, 0.76, 1.72, 48)
    case 'cone':
      return new THREE.ConeGeometry(0.78, 1.82, 48)
    case 'pyramid':
      return createPyramidGeometry()
    default:
      return new THREE.BoxGeometry(1.35, 1.35, 1.35)
  }
}

function createPyramidGeometry() {
  const height = PYRAMID_HEIGHT
  const halfSize = PYRAMID_HALF_SIZE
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
        if (brightness < 0.24) return vec3(0.0);
        if (brightness < 0.44) return vec3(0.25098);
        if (brightness < 0.64) return vec3(0.49804);
        if (brightness < 0.84) return vec3(0.74902);
        return vec3(1.0);
      }

      void main() {
        float diffuse = max(dot(normalize(vWorldNormal), normalize(lightDirection)), 0.0);
        float brightness = clamp(0.28 + diffuse * 0.72, 0.0, 1.0);
        gl_FragColor = vec4(pickTone(brightness), 1.0);
      }
    `,
  })

  material.polygonOffset = true
  material.polygonOffsetFactor = 4
  material.polygonOffsetUnits = 4

  return material
}

function getLightDirection(settings: LightSettings) {
  return new THREE.Vector3(settings.x, settings.y, settings.depth).normalize()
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

function copyRenderToOutput(runtime: ThreeRuntime, shape: ShapeId) {
  const gl = runtime.renderer.getContext()
  gl.readPixels(
    0,
    0,
    CANVAS_SIZE,
    CANVAS_SIZE,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    runtime.pixelBuffer,
  )

  const imageData = runtime.outputContext.createImageData(CANVAS_SIZE, CANVAS_SIZE)
  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    const sourceRow = (CANVAS_SIZE - 1 - y) * CANVAS_SIZE * 4
    const targetRow = y * CANVAS_SIZE * 4
    imageData.data.set(
      runtime.pixelBuffer.subarray(sourceRow, sourceRow + CANVAS_SIZE * 4),
      targetRow,
    )
  }

  if (shape === 'sphere' || shape === 'cone') {
    drawSilhouette(imageData.data)
  }

  drawConstructionLines(runtime, shape, imageData.data)
  runtime.outputContext.putImageData(imageData, 0, 0)
}

function drawConstructionLines(runtime: ThreeRuntime, shape: ShapeId, pixels: Uint8ClampedArray) {
  const group = runtime.shapeGroup
  if (!group) return

  if (shape === 'cube') {
    const halfSize = CUBE_SIZE / 2
    drawProjectedLine(
      pixels,
      runtime.camera,
      group,
      new THREE.Vector3(-halfSize, halfSize, halfSize),
      new THREE.Vector3(-halfSize, -halfSize, halfSize),
    )
  }

  if (shape === 'pyramid') {
    drawProjectedLine(
      pixels,
      runtime.camera,
      group,
      new THREE.Vector3(0, PYRAMID_HEIGHT / 2, 0),
      new THREE.Vector3(-PYRAMID_HALF_SIZE, -PYRAMID_HEIGHT / 2, PYRAMID_HALF_SIZE),
    )
  }
}

function drawProjectedLine(
  pixels: Uint8ClampedArray,
  camera: THREE.Camera,
  group: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
) {
  group.updateMatrixWorld()
  const from = projectToPixel(start, camera, group)
  const to = projectToPixel(end, camera, group)
  drawPixelLine(pixels, from.x, from.y, to.x, to.y)
}

function projectToPixel(point: THREE.Vector3, camera: THREE.Camera, group: THREE.Group) {
  const projected = point.clone().applyMatrix4(group.matrixWorld).project(camera)

  return {
    x: Math.round((projected.x * 0.5 + 0.5) * (CANVAS_SIZE - 1)),
    y: Math.round((-projected.y * 0.5 + 0.5) * (CANVAS_SIZE - 1)),
  }
}

function drawPixelLine(
  pixels: Uint8ClampedArray,
  startX: number,
  startY: number,
  endX: number,
  endY: number,
) {
  let x = startX
  let y = startY
  const dx = Math.abs(endX - startX)
  const dy = Math.abs(endY - startY)
  const stepX = startX < endX ? 1 : -1
  const stepY = startY < endY ? 1 : -1
  let error = dx - dy

  while (true) {
    setBlackPixel(pixels, x, y)
    if (x === endX && y === endY) break

    const nextError = error * 2
    if (nextError > -dy) {
      error -= dy
      x += stepX
    }
    if (nextError < dx) {
      error += dx
      y += stepY
    }
  }
}

function setBlackPixel(pixels: Uint8ClampedArray, x: number, y: number) {
  if (x < 0 || y < 0 || x >= CANVAS_SIZE || y >= CANVAS_SIZE) return

  const pixelIndex = (y * CANVAS_SIZE + x) * 4
  pixels[pixelIndex] = 0
  pixels[pixelIndex + 1] = 0
  pixels[pixelIndex + 2] = 0
  pixels[pixelIndex + 3] = 255
}

function drawSilhouette(pixels: Uint8ClampedArray) {
  const mask = new Uint8Array(CANVAS_SIZE * CANVAS_SIZE)

  for (let index = 0; index < mask.length; index += 1) {
    const pixelIndex = index * 4
    const r = pixels[pixelIndex]
    const g = pixels[pixelIndex + 1]
    const b = pixels[pixelIndex + 2]
    const spread = Math.max(r, g, b) - Math.min(r, g, b)

    mask[index] = spread <= 4 ? 1 : 0
  }

  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    for (let x = 0; x < CANVAS_SIZE; x += 1) {
      const index = y * CANVAS_SIZE + x
      if (!mask[index]) continue

      const touchesBackground =
        x === 0 ||
        y === 0 ||
        x === CANVAS_SIZE - 1 ||
        y === CANVAS_SIZE - 1 ||
        !mask[index - 1] ||
        !mask[index + 1] ||
        !mask[index - CANVAS_SIZE] ||
        !mask[index + CANVAS_SIZE]

      if (!touchesBackground) continue

      setBlackPixel(pixels, x, y)
    }
  }
}

function disposeThreeRuntime(runtime: ThreeRuntime) {
  if (runtime.shapeGroup) {
    disposeObject3D(runtime.shapeGroup)
  }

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

function getShapeBackground(shape: ShapeId) {
  return SHAPES.find((item) => item.id === shape)?.background ?? '#dfe9e4'
}

export default App
