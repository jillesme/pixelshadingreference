import { useEffect, useRef, useState } from 'react'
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

type Vec3 = {
  x: number
  y: number
  z: number
}

type LightSettings = {
  x: number
  y: number
  depth: number
}

type SurfaceSample = {
  normal: Vec3
  face: string
}

type Point = [number, number]

type PolygonFace = {
  face: string
  normal: Vec3
  points: Point[]
}

const CUBE_FACES: PolygonFace[] = [
  {
    face: 'cube-top',
    normal: normalize({ x: 0, y: 0.84, z: 0.54 }),
    points: [
      [56, 18],
      [84, 32],
      [56, 46],
      [28, 32],
    ],
  },
  {
    face: 'cube-left',
    normal: normalize({ x: -0.78, y: -0.05, z: 0.62 }),
    points: [
      [28, 32],
      [56, 46],
      [56, 78],
      [28, 64],
    ],
  },
  {
    face: 'cube-right',
    normal: normalize({ x: 0.78, y: -0.05, z: 0.62 }),
    points: [
      [84, 32],
      [56, 46],
      [56, 78],
      [84, 64],
    ],
  },
]

const PYRAMID_FACES: PolygonFace[] = [
  {
    face: 'pyramid-left',
    normal: normalize({ x: -0.64, y: 0.24, z: 0.73 }),
    points: [
      [56, 8],
      [24, 72],
      [56, 88],
    ],
  },
  {
    face: 'pyramid-right',
    normal: normalize({ x: 0.64, y: 0.24, z: 0.73 }),
    points: [
      [56, 8],
      [56, 88],
      [88, 72],
    ],
  },
]

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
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

    renderPixelReference(
      canvas,
      shape,
      makeLightVector({ x: lightX, y: lightY, depth: lightDepth }),
      showShadow,
    )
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

function renderPixelReference(
  canvas: HTMLCanvasElement,
  shape: ShapeId,
  lightVector: Vec3,
  showShadow: boolean,
) {
  const context = canvas.getContext('2d')
  if (!context) return

  const samples: (SurfaceSample | null)[] = []

  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    for (let x = 0; x < CANVAS_SIZE; x += 1) {
      samples[y * CANVAS_SIZE + x] = sampleShape(shape, x, y)
    }
  }

  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
  context.fillStyle = '#dfe9e4'
  context.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
  context.fillStyle = '#cbd9d3'
  context.fillRect(0, 84, CANVAS_SIZE, 2)

  if (showShadow) {
    drawShadow(context, shape, lightVector)
  }

  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    for (let x = 0; x < CANVAS_SIZE; x += 1) {
      const sample = samples[y * CANVAS_SIZE + x]
      if (!sample) continue

      const toneIndex = getShapeToneIndex(shape, sample, lightVector)
      context.fillStyle =
        isOutlinePixel(samples, x, y) || isConstructionEdgePixel(shape, samples, x, y)
          ? TONES[0]
          : TONES[toneIndex]
      context.fillRect(x, y, 1, 1)
    }
  }

  drawShapeConstructionLines(context, shape)
}

function sampleShape(shape: ShapeId, x: number, y: number): SurfaceSample | null {
  switch (shape) {
    case 'cube':
      return samplePolygonFaces(CUBE_FACES, x, y)
    case 'sphere':
      return sampleSphere(x, y)
    case 'cylinder':
      return sampleCylinder(x, y)
    case 'cone':
      return sampleCone(x, y)
    case 'pyramid':
      return samplePolygonFaces(PYRAMID_FACES, x, y)
    default:
      return null
  }
}

function sampleSphere(x: number, y: number): SurfaceSample | null {
  const radius = 32
  const dx = (x + 0.5 - 56) / radius
  const dy = (48 - (y + 0.5)) / radius
  const distance = dx * dx + dy * dy

  if (distance > 1) return null

  return {
    face: 'sphere',
    normal: normalize({
      x: dx,
      y: dy,
      z: Math.sqrt(1 - distance),
    }),
  }
}

function sampleCylinder(x: number, y: number): SurfaceSample | null {
  const centerX = 56
  const topY = 30
  const bottomY = 72
  const radiusX = 28
  const radiusY = 10
  const dx = x + 0.5 - centerX
  const topEllipse = (dx / radiusX) ** 2 + ((y + 0.5 - topY) / radiusY) ** 2
  const bottomEllipse = (dx / radiusX) ** 2 + ((y + 0.5 - bottomY) / radiusY) ** 2

  if (topEllipse <= 1) {
    return {
      face: 'cylinder-top',
      normal: normalize({ x: 0, y: 0.7, z: 0.72 }),
    }
  }

  if (Math.abs(dx) <= radiusX && y + 0.5 >= topY && y + 0.5 <= bottomY) {
    const sideX = dx / radiusX
    return {
      face: 'cylinder-side',
      normal: normalize({
        x: sideX,
        y: 0,
        z: Math.sqrt(Math.max(0, 1 - sideX * sideX)),
      }),
    }
  }

  if (bottomEllipse <= 1 && y + 0.5 > bottomY) {
    const sideX = dx / radiusX
    return {
      face: 'cylinder-bottom',
      normal: normalize({
        x: sideX,
        y: -0.12,
        z: Math.sqrt(Math.max(0, 1 - sideX * sideX)),
      }),
    }
  }

  return null
}

function sampleCone(x: number, y: number): SurfaceSample | null {
  const apexY = 18
  const baseY = 76
  const centerX = 56
  const radiusX = 29
  const radiusY = 8
  const py = y + 0.5
  const dx = x + 0.5 - centerX

  if (py >= apexY && py <= baseY) {
    const progress = (py - apexY) / (baseY - apexY)
    const width = Math.max(1, radiusX * progress)

    if (Math.abs(dx) <= width) {
      const sideX = dx / width
      return {
        face: 'cone-side',
        normal: getConeSideNormal(sideX),
      }
    }
  }

  const baseEllipse = (dx / radiusX) ** 2 + ((py - baseY) / radiusY) ** 2
  if (baseEllipse <= 1 && py > baseY) {
    const sideX = dx / radiusX
    return {
      face: 'cone-side',
      normal: getConeSideNormal(sideX),
    }
  }

  return null
}

function getConeSideNormal(sideX: number): Vec3 {
  return normalize({
    x: sideX * 0.9,
    y: 0.18,
    z: Math.sqrt(Math.max(0, 1 - sideX * sideX)) * 0.82,
  })
}

function samplePolygonFaces(faces: PolygonFace[], x: number, y: number): SurfaceSample | null {
  for (const face of faces) {
    if (pointInPolygon(x + 0.5, y + 0.5, face.points)) {
      return {
        face: face.face,
        normal: face.normal,
      }
    }
  }

  return null
}

function pointInPolygon(x: number, y: number, points: Point[]) {
  let inside = false

  for (
    let index = 0, previousIndex = points.length - 1;
    index < points.length;
    previousIndex = index, index += 1
  ) {
    const [currentX, currentY] = points[index]
    const [previousX, previousY] = points[previousIndex]
    const intersects =
      currentY > y !== previousY > y &&
      x < ((previousX - currentX) * (y - currentY)) / (previousY - currentY) + currentX

    if (intersects) inside = !inside
  }

  return inside
}

function drawShadow(context: CanvasRenderingContext2D, shape: ShapeId, lightVector: Vec3) {
  const shadowSizes: Record<ShapeId, { radiusX: number; radiusY: number; centerY: number }> = {
    cube: { radiusX: 34, radiusY: 8, centerY: 88 },
    sphere: { radiusX: 30, radiusY: 8, centerY: 84 },
    cylinder: { radiusX: 34, radiusY: 8, centerY: 86 },
    cone: { radiusX: 34, radiusY: 7, centerY: 87 },
    pyramid: { radiusX: 36, radiusY: 8, centerY: 88 },
  }
  const { radiusX, radiusY, centerY } = shadowSizes[shape]
  const centerX = 56 - lightVector.x * 12
  const shadowCenterY = centerY + lightVector.y * 8

  for (let y = 0; y < CANVAS_SIZE; y += 1) {
    for (let x = 0; x < CANVAS_SIZE; x += 1) {
      const dx = (x + 0.5 - centerX) / radiusX
      const dy = (y + 0.5 - shadowCenterY) / radiusY
      const distance = dx * dx + dy * dy

      if (distance > 1) continue
      if (distance > 0.72 && (x + y) % 2 === 0) continue

      context.fillStyle = distance > 0.52 ? TONES[3] : TONES[2]
      context.fillRect(x, y, 1, 1)
    }
  }
}

function drawShapeConstructionLines(context: CanvasRenderingContext2D, shape: ShapeId) {
  context.fillStyle = TONES[0]

  switch (shape) {
    case 'cylinder':
      drawPixelEllipse(context, 56, 30, 28, 10)
      break
    case 'cone':
      drawPixelArc(context, 56, 76, 29, 8, 0, Math.PI)
      break
    default:
      break
  }
}

function drawPixelLine(context: CanvasRenderingContext2D, start: Point, end: Point) {
  let [x0, y0] = start
  const [x1, y1] = end
  const dx = Math.abs(x1 - x0)
  const dy = -Math.abs(y1 - y0)
  const stepX = x0 < x1 ? 1 : -1
  const stepY = y0 < y1 ? 1 : -1
  let error = dx + dy

  while (true) {
    context.fillRect(x0, y0, 1, 1)

    if (x0 === x1 && y0 === y1) break

    const doubledError = error * 2

    if (doubledError >= dy) {
      error += dy
      x0 += stepX
    }

    if (doubledError <= dx) {
      error += dx
      y0 += stepY
    }
  }
}

function drawPixelEllipse(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
) {
  drawPixelArc(context, centerX, centerY, radiusX, radiusY, 0, Math.PI * 2)
}

function drawPixelArc(
  context: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  startAngle: number,
  endAngle: number,
) {
  const steps = Math.max(24, Math.ceil(Math.max(radiusX, radiusY) * Math.abs(endAngle - startAngle)))
  let previousPoint: Point | null = null

  for (let step = 0; step <= steps; step += 1) {
    const progress = step / steps
    const angle = startAngle + (endAngle - startAngle) * progress
    const point: Point = [
      Math.round(centerX + Math.cos(angle) * radiusX),
      Math.round(centerY + Math.sin(angle) * radiusY),
    ]

    if (previousPoint) {
      drawPixelLine(context, previousPoint, point)
    } else {
      context.fillRect(point[0], point[1], 1, 1)
    }

    previousPoint = point
  }
}

function getShapeToneIndex(shape: ShapeId, sample: SurfaceSample, lightVector: Vec3) {
  if (shape === 'cylinder') {
    return getCylinderToneIndex(sample, lightVector)
  }

  if (shape === 'cone') {
    return getConeToneIndex(sample.normal, lightVector)
  }

  return getToneIndex(sample.normal, lightVector)
}

function getToneIndex(normal: Vec3, lightVector: Vec3) {
  const ambient = 0.08
  const diffuse = Math.max(0, dot(normal, lightVector))
  const brightness = clamp(ambient + diffuse * 0.92, 0, 1)

  return Math.round(brightness * (TONES.length - 1))
}

function getConeToneIndex(normal: Vec3, lightVector: Vec3) {
  const diffuse = Math.max(0, dot(normal, lightVector))

  if (diffuse > 0.95) return 4
  if (diffuse > 0.68) return 3
  if (diffuse > 0.42) return 2
  if (diffuse > 0.18) return 1

  return 0
}

function getCylinderToneIndex(sample: SurfaceSample, lightVector: Vec3) {
  const diffuse = Math.max(0, dot(sample.normal, lightVector))

  if (sample.face === 'cylinder-top') {
    if (diffuse > 0.88) return 3
    if (diffuse > 0.52) return 2
    if (diffuse > 0.22) return 1

    return 0
  }

  if (diffuse > 0.96) return 4
  if (diffuse > 0.78) return 3
  if (diffuse > 0.52) return 2
  if (diffuse > 0.24) return 1

  return 0
}

function isOutlinePixel(samples: (SurfaceSample | null)[], x: number, y: number) {
  const offsets = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]

  return offsets.some(([offsetX, offsetY]) => {
    const nextX = x + offsetX
    const nextY = y + offsetY

    if (nextX < 0 || nextX >= CANVAS_SIZE || nextY < 0 || nextY >= CANVAS_SIZE) return true

    return samples[nextY * CANVAS_SIZE + nextX] === null
  })
}

function isConstructionEdgePixel(
  shape: ShapeId,
  samples: (SurfaceSample | null)[],
  x: number,
  y: number,
) {
  if (shape !== 'cube' && shape !== 'pyramid') return false

  const sample = samples[y * CANVAS_SIZE + x]
  if (!sample) return false

  const faceRank: Record<string, number> = {
    'cube-top': 0,
    'cube-left': 1,
    'cube-right': 1,
    'pyramid-left': 0,
    'pyramid-right': 1,
  }

  const neighbors = [
    [x - 1, y],
    [x, y - 1],
  ]

  return neighbors.some(([nextX, nextY]) => {
    if (nextX < 0 || nextY < 0) return false

    const neighbor = samples[nextY * CANVAS_SIZE + nextX]
    if (!neighbor || neighbor.face === sample.face) return false

    return faceRank[sample.face] >= faceRank[neighbor.face]
  })
}

function makeLightVector(light: LightSettings) {
  return normalize({
    x: light.x,
    y: light.y,
    z: light.depth,
  })
}

function normalize(vector: Vec3): Vec3 {
  const length = Math.hypot(vector.x, vector.y, vector.z) || 1

  return {
    x: vector.x / length,
    y: vector.y / length,
    z: vector.z / length,
  }
}

function dot(left: Vec3, right: Vec3) {
  return left.x * right.x + left.y * right.y + left.z * right.z
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export default App
