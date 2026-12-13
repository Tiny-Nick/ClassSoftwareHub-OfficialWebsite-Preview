
import { edgeOf, shapeOf, type Edge, type Shape } from './lens'

type Colour = readonly [number, number, number, number]

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

const RIM_WIDTH = 1.22
const EDGE_WIDTH = 0.5

/** 一圈边光（iOS 风格）。 */
export function rimMap(
  { width, height, radius, exponent = 2 }: Shape,
  shine: number,
  density: number,
  edge: Colour = [0, 0, 0, 0],
): { columns: number; rows: number; data: Uint8ClampedArray } {
  const columns = Math.max(1, Math.round(width * density))
  const rows = Math.max(1, Math.round(height * density))
  const data = new Uint8ClampedArray(columns * rows * 4)
  const halfWidth = width / 2
  const halfHeight = height / 2
  const corner = clamp(radius, 0, Math.min(halfWidth, halfHeight))
  const half = 0.5 / density
  const at: Edge = { distance: 0, x: 0, y: 0 }
  const band = 2 * RIM_WIDTH + 2 / density
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * height - halfHeight
    const down = halfHeight - Math.abs(y)
    const inner = down > band ? halfWidth - Math.max(band, down < corner ? corner : 0) : 0
    const from = inner > 0 ? Math.ceil(((halfWidth - inner) / width) * columns) : columns
    const to = columns - from
    for (let column = 0; column < columns; column++) {
      if (column === from && to > from) column = to
      const x = ((column + 0.5) / columns) * width - halfWidth
      edgeOf(x, y, halfWidth, halfHeight, corner, exponent, at)
      const depth = -at.distance
      if (depth < -half || depth > 2 * RIM_WIDTH) continue
      const nx = Math.sign(x) * at.x
      const ny = Math.sign(y) * at.y
      const facing = Math.abs(nx + ny)
      const along = Math.max(0, depth) / (RIM_WIDTH * Math.sqrt(Math.max(1, facing)))
      const cover = clamp((depth + half) * density, 0, 1)
      const lined = clamp((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1)
      const light = along < 1 ? shine * Math.min(1, facing) ** 1.5 * (1 - along ** 1.5) * cover : 0
      const line = edge[3] * lined * (1 - light)
      const alpha = light + line
      if (alpha <= 0) continue
      const i = (row * columns + column) * 4
      for (let channel = 0; channel < 3; channel++) {
        data[i + channel] = Math.round((255 * light + edge[channel]! * line) / alpha)
      }
      data[i + 3] = Math.round(255 * alpha)
    }
  }
  return { columns, rows, data }
}

const GLOW = 0.31
const GLOW_FALL = 2.1
const GLOW_REACH = 7

/** 上下两条边的柔光（macOS 控件风格）。 */
export function alongRimMap(
  { width, height, radius, exponent = 2 }: Shape,
  shine: number,
  density: number,
): { columns: number; rows: number; data: Uint8ClampedArray } {
  const columns = Math.max(1, Math.round(width * density))
  const rows = Math.max(1, Math.round(height * density))
  const data = new Uint8ClampedArray(columns * rows * 4)
  const halfWidth = width / 2
  const halfHeight = height / 2
  const corner = clamp(radius, 0, Math.min(halfWidth, halfHeight))
  const half = 0.5 / density
  const at: Edge = { distance: 0, x: 0, y: 0 }
  const band = GLOW_REACH + 2 / density
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) / rows) * height - halfHeight
    if (halfHeight - Math.abs(y) > band) continue
    for (let column = 0; column < columns; column++) {
      const x = ((column + 0.5) / columns) * width - halfWidth
      edgeOf(x, y, halfWidth, halfHeight, corner, exponent, at)
      const depth = -at.distance
      if (depth < -half || depth > GLOW_REACH) continue
      const facing = at.y
      if (facing <= 0) continue
      const inside = Math.max(0, depth)
      const along = inside / RIM_WIDTH
      const line = along < 1 ? 1 - along ** 1.5 : 0
      const glow = GLOW * Math.exp(-inside / GLOW_FALL) * (1 - inside / GLOW_REACH)
      const alpha = shine * facing ** 3 * Math.max(line, glow) * clamp((depth + half) * density, 0, 1)
      if (alpha <= 0) continue
      const i = (row * columns + column) * 4
      data[i] = data[i + 1] = data[i + 2] = 255
      data[i + 3] = Math.round(255 * alpha)
    }
  }
  return { columns, rows, data }
}

function parseColour(context: CanvasRenderingContext2D, colour: string): Colour {
  context.fillStyle = '#0000'
  context.fillStyle = colour
  const value = String(context.fillStyle)
  if (value.startsWith('#')) {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16))
    return [r!, g!, b!, 1]
  }
  const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number)
  return [r, g, b, a]
}

const rims = new Map<string, string>()
const KEPT = 64
let palette: CanvasRenderingContext2D | null | undefined

function rimPicture(shape: Shape, shine: number, edge: Colour | null, density: number): string | undefined {
  const width = Math.max(4, Math.round(shape.width / 4) * 4)
  const height = Math.max(4, Math.round(shape.height / 4) * 4)
  const radius = Math.min(shape.radius, Math.min(width, height) / 2)
  const key = [width, height, radius, shape.exponent ?? 2, shine, edge ?? 'along', density].join('|')
  let url = rims.get(key)
  if (url) {
    rims.delete(key)
    rims.set(key, url)
    return url
  }
  const mapShape = { ...shape, width, height, radius }
  const { columns, rows, data } = edge ? rimMap(mapShape, shine, density, edge) : alongRimMap(mapShape, shine, density)
  const canvas = document.createElement('canvas')
  canvas.width = columns
  canvas.height = rows
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return undefined
  const image = context.createImageData(columns, rows)
  image.data.set(data)
  context.putImageData(image, 0, 0)
  url = canvas.toDataURL()
  rims.set(key, url)
  if (rims.size > KEPT) rims.delete(rims.keys().next().value!)
  return url
}

/**
 * 写上 --lg-rim，并打 data-rim（有边光时 0.5px 内描边交给贴图，避免压住亮线）。
 */
export function paintRim(glass: HTMLElement): void {
  const style = getComputedStyle(glass)
  const shape = shapeOf(glass, style)
  if (!shape) return
  const area = shape.width * shape.height
  if (area > 700_000) {
    glass.removeAttribute('data-rim')
    glass.style.removeProperty('--lg-rim')
    return
  }
  palette ??= document.createElement('canvas').getContext('2d')
  if (!palette) return
  const tuned = parseFloat(style.getPropertyValue('--lg-rim-shine'))
  const shine = Number.isFinite(tuned) ? clamp(tuned, 0, 1) : 0.13
  const along = style.getPropertyValue('--lg-rim-lit').trim() === 'along'
  const edge = along
    ? null
    : parseColour(palette, style.getPropertyValue('--lg-edge').trim() || 'transparent')
  const density = Math.max(
    0.5,
    Math.min(devicePixelRatio || 1, 1.5) * Math.min(1, 1400 / Math.max(shape.width, shape.height)),
  )
  const url = rimPicture(shape, shine, edge, density)
  if (!url) return
  glass.style.setProperty('--lg-rim', `url("${url}")`)
  glass.setAttribute('data-rim', '')
}
