/* 液态玻璃的折射核心，移植自 glisse（MIT，https://github.com/0kzh/glisse，
   src/internal/lens.ts）。只保留官网需要的“背景透镜”部分：
   按形状算出边缘位移贴图，装进 SVG 滤镜，交给 backdrop-filter 弯折玻璃背后的页面。

   原理与 glisse 一致：玻璃边缘是一条约 depth 宽的斜面，光穿过它时按斯涅尔定律
   （n = 1.5）弯折，越靠边弯得越多；贴图用灰度记录每个像素“往哪个方向拉、拉多少”，
   滤镜分 R/G/B 三遍位移，红比蓝多偏 12%（dispersion），于是边缘出现色散。
   参数沿用 glisse 的 GLASS：depth 0.3、maxDepth 36、strength 2、dispersion 0.6。 */

const NS = 'http://www.w3.org/2000/svg'

export interface Shape {
  width: number
  height: number
  radius: number
  /** 圆角曲线指数：2 为圆角，4 为 squircle（corner-shape: squircle）。 */
  exponent?: number
}

export interface LensOptions {
  strength: number
  strengthProperty?: string
  dispersion: number
  dispersionProperty?: string
  depth: number
  dome: number
  splay: number
  relative?: boolean
  paintsLight?: boolean
  bezel?: boolean
  maxDepth?: number
}

/** 与 glisse 的 GLASS 同参：玻璃边缘 0.3 倍短边宽、最多 36px 的斜面。 */
export const GLASS: LensOptions = {
  strength: 2,
  strengthProperty: '--lg-glass-bend',
  dispersion: 0.6,
  dispersionProperty: '--lg-glass-dispersion',
  depth: 0.3,
  maxDepth: 36,
  dome: 0,
  splay: 1,
  relative: true,
  bezel: true,
  paintsLight: true,
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/* 位移贴图按 8px 分桶、最长边不超过 560px。贴图本身是平滑的灰度场，
   拉伸几个像素看不出来，但同一尺寸的卡片能共用一张图，首屏建图量降一个数量级。 */
const MAP_BUCKET = 8
const MAX_MAP_EDGE = 560

const bucket = (value: number): number => Math.max(MAP_BUCKET, Math.round(value / MAP_BUCKET) * MAP_BUCKET)

/** 点到形状边缘的位置：distance 为负表示在里面；x/y 是最近边缘的外法线方向。 */
export interface Edge {
  distance: number
  x: number
  y: number
}

// 圆角矩形的角是超椭圆 x^e + y^e = r^e（圆角 e = 2，squircle e = 4）。
// 超椭圆没有精确距离公式，这里用曲线水平面 r - (x^e + y^e)^(1/e) 折算，
// 除以该处梯度长度，得到边缘附近的距离；再向里平滑到 1，误差在 3% 以内。
function squarer(x: number, y: number, radius: number, exponent: number, edge: Edge): void {
  const most = Math.max(x, y)
  const across = x / most
  const down = y / most
  const level = most * (across ** exponent + down ** exponent) ** (1 / exponent)
  const nx = across ** (exponent - 1)
  const ny = down ** (exponent - 1)
  const length = Math.hypot(nx, ny)
  const slope = length / (level / most) ** (exponent - 1)
  const depth = radius - level
  const eased = depth > 0 ? slope + ((1 - slope) * depth) / radius : slope
  edge.distance = -Math.min(radius, depth / eased)
  edge.x = nx / length
  edge.y = ny / length
}

export function edgeOf(
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  radius: number,
  exponent: number,
  edge: Edge,
): void {
  const qx = Math.abs(x) - halfWidth + radius
  const qy = Math.abs(y) - halfHeight + radius
  if (qx > 0 && qy > 0) {
    if (exponent === 2 || radius <= 0) {
      const length = Math.hypot(qx, qy)
      edge.distance = length - radius
      edge.x = qx / length
      edge.y = qy / length
    } else squarer(qx, qy, radius, exponent, edge)
  } else if (qx > qy) {
    edge.distance = qx - radius
    edge.x = 1
    edge.y = 0
  } else {
    edge.distance = qy - radius
    edge.x = 0
    edge.y = 1
  }
}

const measured: Edge = { distance: 0, x: 0, y: 0 }

export function distance(
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
  radius: number,
  exponent = 2,
): number {
  if (exponent !== 2) {
    edgeOf(x, y, halfWidth, halfHeight, radius, exponent, measured)
    return measured.distance
  }
  const qx = Math.abs(x) - halfWidth + radius
  const qy = Math.abs(y) - halfHeight + radius
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius
}

export function depthOf({ width, height }: Shape, options: LensOptions): number {
  const depth = options.depth * (options.relative ? Math.min(width, height) : 1)
  return options.maxDepth === undefined ? depth : Math.min(depth, options.maxDepth)
}

// 斜面的弯折量：一道光线垂直穿过 squircle 表面，经折射率 1.5 的玻璃，
// 落点比入射点多偏出 tan(入射角 - 折射角) × 玻璃厚度，边缘为 1，向内归 0。
const BEZEL = (() => {
  const samples = new Float32Array(256)
  let most = 0
  for (let i = 0; i < samples.length; i++) {
    const t = Math.max(0.004, i / (samples.length - 1))
    const surface = (1 - (1 - t) ** 4) ** 0.25
    const incident = Math.atan((1 - t) ** 3 / surface ** 3)
    const refracted = Math.asin(Math.sin(incident) / 1.5)
    samples[i] = Math.tan(incident - refracted) * (0.6 + surface)
    most = Math.max(most, samples[i]!)
  }
  return samples.map((sample) => sample / most)
})()

function bezel(t: number): number {
  const at = clamp(t, 0, 1) * (BEZEL.length - 1)
  const lower = Math.floor(at)
  const a = BEZEL[lower]!
  return a + (BEZEL[Math.min(lower + 1, BEZEL.length - 1)]! - a) * (at - lower)
}

interface Pull {
  edge: number
  x: number
  y: number
  amount: number
}

function puller(shape: Shape, options: LensOptions): (x: number, y: number, pull: Pull) => void {
  const halfWidth = shape.width / 2
  const halfHeight = shape.height / 2
  const radius = clamp(shape.radius, 0, Math.min(halfWidth, halfHeight))
  const exponent = shape.exponent ?? 2
  const depth = depthOf(shape, options)
  const round = clamp(Math.max(radius, depth), 0, Math.min(halfWidth, halfHeight))
  return (x, y, pull) => {
    pull.edge = distance(x, y, halfWidth, halfHeight, radius, exponent)
    pull.x = pull.y = pull.amount = 0
    if (pull.edge >= 0 || depth <= 0 || -pull.edge >= depth) return
    const qx = Math.abs(x) - halfWidth + round
    const qy = Math.abs(y) - halfHeight + round
    if (qx > 0 && qy > 0) {
      const most = Math.max(qx, qy)
      const towardsX = exponent === 2 ? qx : (qx / most) ** (exponent - 1)
      const towardsY = exponent === 2 ? qy : (qy / most) ** (exponent - 1)
      const length = Math.hypot(towardsX, towardsY)
      pull.x = (Math.sign(x) * towardsX) / length
      pull.y = (Math.sign(y) * towardsY) / length
    } else if (qx > qy) pull.x = Math.sign(x)
    else pull.y = Math.sign(y)
    pull.amount = bezel(-pull.edge / depth)
  }
}

// 拉满约二十分之一即算完全弯折，边缘最后一像素做平滑。
const bends = ({ edge, amount }: Pull) => Math.min(1, amount * 20, -edge)

export interface LensMap {
  columns: number
  rows: number
  across: Uint8ClampedArray
  down: Uint8ClampedArray
  light: Uint8ClampedArray
}

interface Light {
  angle: number
  glow: number
  spread: number
  glowPower: number
  edge: number
  edgeWidth: number
  edgePower: number
}

// 只借用 glisse 的灯光常量：官网的玻璃自己画边光（paintsLight），
// 滤镜里的光强为 0，light 贴图只当作“哪里发生弯折”的蒙版使用。
const DARK: Light = { angle: 45, glow: 0.4, spread: 0.5, glowPower: 1.5, edge: 0.5, edgeWidth: 2, edgePower: 1.5 }

/** 画一张透镜贴图：灰度记录横向/纵向位移，alpha 记录弯折区域。 */
export function lensMap(shape: Shape, options: LensOptions, light: Light, density: number): LensMap {
  const { width, height } = shape
  const halfWidth = width / 2
  const halfHeight = height / 2
  const columns = Math.max(1, Math.round(width * density))
  const rows = Math.max(1, Math.round(height * density))
  const across = new Uint8ClampedArray(columns * rows * 4)
  const down = new Uint8ClampedArray(columns * rows * 4)
  const caught = new Uint8ClampedArray(columns * rows * 4)
  const grey = (data: Uint8ClampedArray, i: number, value: number, alpha = 255) => {
    data[i] = data[i + 1] = data[i + 2] = value
    data[i + 3] = alpha
  }
  const pullAt = puller(shape, options)
  const pull: Pull = { edge: 0, x: 0, y: 0, amount: 0 }
  const cos = Math.cos((light.angle * Math.PI) / 180)
  const sin = Math.sin((light.angle * Math.PI) / 180)
  const glowStart = (1 - light.spread) * Math.SQRT2
  const glowRange = light.spread * Math.SQRT2
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = (row * columns + column) * 4
      const x = ((column + 0.5) / columns) * width - halfWidth
      const y = ((row + 0.5) / rows) * height - halfHeight
      pullAt(x, y, pull)
      const { edge, amount: falloff } = pull
      const inside = Math.round(255 * clamp(-edge, 0, 1))
      if (edge >= 0) {
        grey(across, i, 128)
        grey(down, i, 128)
        grey(caught, i, 128, 0)
        continue
      }
      grey(across, i, Math.round((0.5 - 0.5 * pull.x * falloff) * 255))
      grey(down, i, Math.round((0.5 - 0.5 * pull.y * falloff) * 255))
      const facing = Math.abs(clamp(x / halfWidth, -1, 1) * cos + clamp(y / halfHeight, -1, 1) * sin)
      const glow =
        glowRange > 0.001
          ? light.glow * clamp((facing - glowStart) / glowRange, 0, 1) ** light.glowPower * falloff
          : 0
      const rim = light.edge * Math.max(0, 1 + edge / light.edgeWidth) * facing ** light.edgePower
      grey(caught, i, Math.round(127 * Math.min(1, glow + rim) + 128), Math.round(255 * bends(pull)))
    }
  }
  return { columns, rows, across, down, light: caught }
}

interface Encoded {
  across: string
  down: string
  light: string
}

const encoded = new Map<string, Encoded>()

function encode(key: string, draw: () => LensMap): Encoded | null {
  const cached = encoded.get(key)
  if (cached) return cached
  const map = draw()
  const canvas = document.createElement('canvas')
  canvas.width = map.columns
  canvas.height = map.rows
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  const image = context.createImageData(map.columns, map.rows)
  const png = (data: Uint8ClampedArray) => {
    image.data.set(data)
    context.putImageData(image, 0, 0)
    return canvas.toDataURL()
  }
  const result = { across: png(map.across), down: png(map.down), light: png(map.light) }
  encoded.set(key, result)
  return result
}

interface Host {
  svg: SVGSVGElement
  defs: SVGDefsElement
}

let host: Host | null = null

/** 页面级单例：所有滤镜都挂在同一个 0×0 的 <svg><defs> 上。 */
export function container(): Host {
  if (host && host.svg.isConnected) return host
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('focusable', 'false')
  svg.style.position = 'absolute'
  svg.style.pointerEvents = 'none'
  const defs = document.createElementNS(NS, 'defs')
  svg.append(defs)
  document.body.append(svg)
  host = { svg, defs }
  return host
}

function element<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, tag)
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value))
  return node
}

const CHANNELS = [
  '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0',
  '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0',
  '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0',
]

interface Graph {
  filter: SVGFilterElement
  boxed: SVGElement[]
  rays: [SVGElement, SVGElement][]
}

/**
 * 一张滤镜：每个颜色独立位移（红 1.2×、绿 1.1×、蓝 1×），
 * 再按贴图 alpha 把“弯折过的内容”和“原内容”接回去。
 * 与 glisse 的 graph() 一致，只是去掉了官网用不到的墨色、模糊与替身分支。
 */
function graph(maps: Encoded): Graph {
  const filter = element('filter', {
    filterUnits: 'userSpaceOnUse',
    primitiveUnits: 'userSpaceOnUse',
    'color-interpolation-filters': 'sRGB',
  })
  const image = (href: string, result: string) =>
    element('feImage', { href, preserveAspectRatio: 'none', result })
  const boxed: SVGElement[] = [
    image(maps.across, 'across'),
    image(maps.down, 'down'),
    image(maps.light, 'raw'),
    element('feFlood', { 'flood-color': 'rgb(128,128,128)', result: 'neutral' }),
  ]
  filter.append(...boxed)
  for (const pull of ['across', 'down']) {
    const half = element('feComponentTransfer', { in: `${pull}-grey`, result: `${pull}-pull` })
    half.append(element('feFuncA', { type: 'linear', slope: 0, intercept: 0.5 }))
    filter.append(
      element('feComposite', { in: pull, in2: 'neutral', operator: 'over', result: `${pull}-grey` }),
      half,
    )
  }
  const rays = CHANNELS.map((_, index): [SVGElement, SVGElement] => {
    const across = element('feDisplacementMap', {
      in: 'SourceGraphic',
      in2: 'across-pull',
      xChannelSelector: 'R',
      yChannelSelector: 'A',
      result: `across-${index}`,
    })
    const down = element('feDisplacementMap', {
      in: `across-${index}`,
      in2: 'down-pull',
      xChannelSelector: 'A',
      yChannelSelector: 'R',
      result: `ray-${index}`,
    })
    boxed.push(across)
    filter.append(across, down)
    return [across, down]
  })
  CHANNELS.forEach((channel, index) => {
    filter.append(
      element('feColorMatrix', {
        in: `ray-${index}`,
        type: 'matrix',
        values: `${channel}  0 0 0 0.3333 0`,
        result: `light-${index}`,
      }),
    )
  })
  filter.append(
    element('feComposite', {
      in: 'light-0',
      in2: 'light-1',
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      result: 'light-01',
    }),
    element('feComposite', {
      in: 'light-01',
      in2: 'light-2',
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      result: 'spread',
    }),
    element('feColorMatrix', {
      in: 'spread',
      type: 'matrix',
      values: '3 0 0 0 0  0 3 0 0 0  0 0 3 0 0  0 0 0 1 0',
      result: 'bent',
    }),
    element('feComposite', { in: 'bent', in2: 'raw', operator: 'in', result: 'inside' }),
    element('feComposite', { in: 'SourceGraphic', in2: 'raw', operator: 'out', result: 'outside' }),
    element('feComposite', {
      in: 'inside',
      in2: 'outside',
      operator: 'arithmetic',
      k2: 1,
      k3: 1,
      result: 'seen',
    }),
  )
  return { filter, boxed, rays }
}

interface Placed {
  x: number
  y: number
  width: number
  height: number
  reach: number
  dispersion: number
}

function place(built: Graph, lens: Placed, across: number, down: number): void {
  built.filter.setAttribute('x', '0')
  built.filter.setAttribute('y', '0')
  built.filter.setAttribute('width', String(across))
  built.filter.setAttribute('height', String(down))
  const spectrum = [1 + 0.2 * lens.dispersion, 1 + 0.1 * lens.dispersion, 1]
  built.rays.forEach(([pullAcross, pullDown], index) => {
    pullAcross.setAttribute('scale', String(lens.reach * spectrum[index]!))
    pullDown.setAttribute('scale', String(lens.reach * spectrum[index]!))
  })
  for (const box of built.boxed) {
    box.setAttribute('x', String(lens.x))
    box.setAttribute('y', String(lens.y))
    box.setAttribute('width', String(lens.width))
    box.setAttribute('height', String(lens.height))
  }
}

interface Fit {
  maps: Encoded
  key: string
  reach: number
  dispersion: number
  width: number
  height: number
}

// 浏览器认识的 corner-shape 名字，换算成超椭圆指数 k（圆角 1，squircle 2）。
const SHAPES = new Map([
  ['round', 1],
  ['squircle', 2],
  ['square', Infinity],
  ['bevel', 0],
  ['scoop', -1],
  ['notch', -Infinity],
])

const SQUARE = 10

function squareness(style: CSSStyleDeclaration): number {
  const shape = style.getPropertyValue('corner-top-left-shape').trim()
  const named = SHAPES.get(shape)
  if (named !== undefined) return named
  const k = /^superellipse\(\s*(.+?)\s*\)$/.exec(shape)?.[1]
  if (!k) return 1
  if (k.endsWith('infinity')) return k.startsWith('-') ? -Infinity : Infinity
  const value = parseFloat(k)
  return Number.isFinite(value) ? value : 1
}

/** 玻璃的尺寸与圆角，取布局尺寸（不是缩放后的视觉尺寸）。 */
export function shapeOf(glass: HTMLElement, style: CSSStyleDeclaration = getComputedStyle(glass)): Shape | null {
  const width = glass.offsetWidth
  const height = glass.offsetHeight
  if (!width || !height) return null
  const corner = style.borderTopLeftRadius
  const k = squareness(style)
  const radius =
    k >= SQUARE
      ? 0
      : Math.min(
          width / 2,
          height / 2,
          corner.endsWith('%')
            ? (Math.min(width, height) * parseFloat(corner)) / 100
            : parseFloat(corner) || 0,
        )
  return k > 1 && radius > 0 ? { width, height, radius, exponent: 2 ** k } : { width, height, radius }
}

function tuning(
  style: CSSStyleDeclaration,
  shape: Shape,
  options: LensOptions,
): { reach: number; dispersion: number } {
  const tuned = options.strengthProperty ? parseFloat(style.getPropertyValue(options.strengthProperty)) : NaN
  const strength = Number.isFinite(tuned) ? tuned : options.strength
  const split = options.dispersionProperty
    ? parseFloat(style.getPropertyValue(options.dispersionProperty))
    : NaN
  const dispersion = Number.isFinite(split) ? Math.max(0, split) : options.dispersion
  const reach = strength * (options.bezel ? depthOf(shape, options) : Math.min(shape.width, shape.height))
  return { reach, dispersion }
}

function fit(glass: HTMLElement, options: LensOptions): Fit | null {
  const style = getComputedStyle(glass)
  const shape = shapeOf(glass, style)
  if (!shape) return null
  const { reach, dispersion } = tuning(style, shape, options)
  // 分桶后的尺寸只用于画贴图；滤镜的裁切区域仍用元素的真实尺寸，贴图会被拉伸到正好覆盖。
  const width = bucket(shape.width)
  const height = bucket(shape.height)
  const radius = clamp(shape.radius, 0, Math.min(width, height) / 2)
  const density = Math.max(
    0.25,
    Math.min(devicePixelRatio || 1, 1) * Math.min(1, MAX_MAP_EDGE / Math.max(width, height)),
  )
  const key = [width, height, Math.round(radius * 10), shape.exponent ?? 2, density.toFixed(2)].join('|')
  const maps = encode(key, () => lensMap({ ...shape, width, height, radius }, options, DARK, density))
  if (!maps) return null
  return { maps, key, reach, dispersion, width: shape.width, height: shape.height }
}

let made = 0

/** 同一尺寸、同一弯折参数的玻璃共用一张滤镜；计数归零也不摘，
    留在页面里等下一次复用——重建一张滤镜要重画贴图、重挂节点，
    滚动停下时的卡顿主要就来自这里。关闭玻璃时统一清掉（clearLenses）。 */
const shared = new Map<string, { filter: SVGFilterElement; count: number }>()

/** 关闭玻璃层时清掉所有透镜滤镜。 */
export function clearLenses(): void {
  for (const entry of shared.values()) entry.filter.remove()
  shared.clear()
}

/** 只有 Chromium 会把 SVG 滤镜作用到实时的 backdrop 上（glisse 同样的判定）。 */
export const refractsBackdrop = (): boolean => /Chrom(?:e|ium)\//.test(navigator.userAgent)

/**
 * 给一块玻璃装上“背景透镜”：一张为它尺寸画的位移滤镜，写进 --lg-filter，
 * 由 .glass 的 backdrop-filter 使用。返回卸载函数。
 */
export function fitBackdropLens(glass: HTMLElement, options: LensOptions = GLASS): (() => void) | null {
  const fitted = fit(glass, options)
  if (!fitted) return null
  const key = [fitted.key, fitted.width, fitted.height, fitted.reach.toFixed(2), fitted.dispersion.toFixed(2)].join('|')
  let entry = shared.get(key)
  if (!entry) {
    const built = graph(fitted.maps)
    place(
      built,
      {
        x: 0,
        y: 0,
        width: fitted.width,
        height: fitted.height,
        reach: fitted.reach,
        dispersion: fitted.dispersion,
      },
      fitted.width,
      fitted.height,
    )
    built.filter.id = `csh-glass-${made++}`
    container().defs.append(built.filter)
    entry = { filter: built.filter, count: 0 }
    shared.set(key, entry)
  }
  entry.count++

  const id = entry.filter.id
  glass.style.setProperty('--lg-filter', `url("#${id}") var(--lg-finish, brightness(1) saturate(1.5))`)

  let released = false
  return () => {
    if (released) return
    released = true
    glass.style.removeProperty('--lg-filter')
    const current = shared.get(key)
    if (!current) return
    current.count = Math.max(0, current.count - 1)
    // 不删 filter：保留给下一次 fit 复用，避免滚动停下时重建。
    // 页面关闭玻璃或组件永久移除后由 clearLenses 统一清理。
  }
}
