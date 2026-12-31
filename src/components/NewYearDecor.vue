<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { copy } from '../content/copy'
import { theme } from '../composables/useTheme'

interface Flake {
  x: number
  y: number
  size: number
  speed: number
  sway: number
  phase: number
  kind: number
  angle: number
  spin: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  decay: number
  size: number
  shift: number
  gravity: number
  tail: number
  red: boolean
}

interface Rocket {
  x: number
  y: number
  vx: number
  vy: number
  targetY: number
  kind: FireworkKind
}

interface Flash {
  x: number
  y: number
  life: number
}

type FireworkKind = 'chrysanthemum' | 'peony' | 'willow'

const BANNER_KEY = 'csh-ny-banner-closed'
const LEVELS = 36
const SPRITE_SIZE = 64
const MAX_SPARKS = 1000
const KINDS: FireworkKind[] = ['chrysanthemum', 'peony', 'willow']

const bannerVisible = ref(readBannerVisible())
const leftChars = computed(() => Array.from(copy.newYear.coupletLeft.replace(/\s+/g, '')))
const rightChars = computed(() => Array.from(copy.newYear.coupletRight.replace(/\s+/g, '')))
const fuPop = ref(false)
const canvas = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let sprites: HTMLCanvasElement[] = []
let redSprites: HTMLCanvasElement[] = []
let flashSprite: HTMLCanvasElement | null = null
let coreSprites: HTMLCanvasElement[] = []
let redCoreSprites: HTMLCanvasElement[] = []
let width = 0
let height = 0
let raf = 0
let running = false
let reducedMotion = false
let flakes: Flake[] = []
let sparks: Spark[] = []
let rockets: Rocket[] = []
let flashes: Flash[] = []
let lastTime = 0
let introTimer = 0
let loopTimer = 0
let popTimer = 0

function readBannerVisible(): boolean {
  try {
    return sessionStorage.getItem(BANNER_KEY) !== '1'
  } catch {
    return true
  }
}

/* 预渲染光点精灵贴图：运行时只做 drawImage，不创建渐变与阴影，性能开销最低 */
function buildSprites(): void {
  const dark = theme.value === 'dark'
  const goldList: HTMLCanvasElement[] = []
  const redList: HTMLCanvasElement[] = []
  for (let i = 0; i < LEVELS; i++) {
    const t = i / (LEVELS - 1)
    /* 金色带：香槟白 -> 亮金 -> 琥珀金；红色带：亮橘红 -> 正红 -> 深朱红 */
    const make = (hue: number, light: number, sat: number): HTMLCanvasElement => {
      const c = document.createElement('canvas')
      c.width = SPRITE_SIZE
      c.height = SPRITE_SIZE
      const g = c.getContext('2d')
      if (g) {
        const half = SPRITE_SIZE / 2
        const grad = g.createRadialGradient(half, half, 0, half, half, half)
        grad.addColorStop(0, 'hsla(' + hue + ',' + sat + '%,' + (light + 12) + '%,1)')
        grad.addColorStop(0.18, 'hsla(' + hue + ',' + sat + '%,' + light + '%,1)')
        grad.addColorStop(0.32, 'hsla(' + hue + ',' + sat + '%,' + light + '%,0.4)')
        grad.addColorStop(0.65, 'hsla(' + hue + ',' + sat + '%,' + light + '%,0.08)')
        grad.addColorStop(1, 'hsla(' + hue + ',' + sat + '%,50%,0)')
        g.fillStyle = grad
        g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
      }
      return c
    }
    goldList.push(make(47 - t * 9, dark ? 90 - t * 18 : 66 - t * 16, 100))
    redList.push(make(14 - t * 12, dark ? 72 - t * 16 : 58 - t * 12, 96))
  }
  sprites = goldList
  redSprites = redList

  const makeCores = (cols: string[]): HTMLCanvasElement[] =>
    cols.map((col) => {
      const c = document.createElement('canvas')
      c.width = 16
      c.height = 16
      const g = c.getContext('2d')
      if (g) {
        g.fillStyle = col
        g.beginPath()
        g.arc(8, 8, 6.5, 0, Math.PI * 2)
        g.fill()
      }
      return c
    })
  coreSprites = makeCores(dark ? ['#fff7d6', '#ffe07a', '#ffc844', '#f7b02c'] : ['#ffdb59', '#f7bd29', '#eba015', '#d98b0d'])
  redCoreSprites = makeCores(dark ? ['#ff9678', '#ff6442', '#f5402a', '#e12d1c'] : ['#ff6847', '#f23d24', '#e32618', '#cc1c10'])

  const fc = document.createElement('canvas')
  fc.width = 128
  fc.height = 128
  const fg = fc.getContext('2d')
  if (fg) {
    const grad = fg.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, dark ? 'rgba(255,236,180,0.85)' : 'rgba(255,205,95,0.42)')
    grad.addColorStop(0.35, dark ? 'rgba(255,120,70,0.38)' : 'rgba(235,60,35,0.2)')
    grad.addColorStop(1, 'rgba(255,140,60,0)')
    fg.fillStyle = grad
    fg.fillRect(0, 0, 128, 128)
  }
  flashSprite = fc
}

function dismissBanner(): void {
  bannerVisible.value = false
  try {
    sessionStorage.setItem(BANNER_KEY, '1')
  } catch {
    /* 无痕模式下仅本次隐藏 */
  }
}

function resize(): void {
  const el = canvas.value
  if (!el) return
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
  width = window.innerWidth
  height = window.innerHeight
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
  el.style.width = `${width}px`
  el.style.height = `${height}px`
  ctx = el.getContext('2d')
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = true
  }
  seedFlakes()
}

function seedFlakes(): void {
  const count = reducedMotion ? 0 : width < 768 ? 22 : 46
  flakes = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    size: 1.4 + Math.random() * 2.2,
    speed: 0.35 + Math.random() * 0.8,
    sway: 0.3 + Math.random() * 0.7,
    phase: Math.random() * Math.PI * 2,
    kind: Math.random() < 0.2 ? 2 : Math.random() < 0.34 ? 1 : 0,
    angle: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.04,
  }))
}

function drawSprite(index: number, x: number, y: number, r: number, alpha: number): void {
  if (!ctx || alpha <= 0.01 || r < 0.2) return
  const sp = sprites[Math.max(0, Math.min(LEVELS - 1, index))]
  if (!sp) return
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(sp, x - r, y - r, r * 2, r * 2)
}

/* 三种经典礼花花型：菊型渐变、牡丹重瓣、金垂柳 */
function explode(x: number, y: number, kind: FireworkKind): void {
  flashes.push({ x, y, life: 1 })
  const pushSpark = (angle: number, speed: number, shift: number, decay: number, size: number, gravity: number, tail: number, red: boolean): void => {
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay,
      size,
      shift,
      gravity,
      tail,
      red,
    })
  }

  if (kind === 'chrysanthemum') {
    /* 外圈朱红、中圈流金、内芯亮金，红金分明 */
    const outerCount = 100
    for (let i = 0; i < outerCount; i++) {
      const angle = (Math.PI * 2 * i) / outerCount
      pushSpark(angle, 6.1 * (0.95 + Math.random() * 0.1), 0, 0.007, 1.9, 0.02, 5, true)
    }
    for (let i = 0; i < 70; i++) {
      const angle = (Math.PI * 2 * (i + 0.5)) / 70
      pushSpark(angle, 4.3, 0, 0.0085, 1.8, 0.02, 5, false)
    }
    for (let i = 0; i < 32; i++) {
      const angle = (Math.PI * 2 * i) / 32
      pushSpark(angle, 2.5, 0, 0.01, 1.6, 0.018, 4, false)
    }
  } else if (kind === 'peony') {
    /* 金红混瓣重瓣牡丹 */
    for (let i = 0; i < 140; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = 2.2 + Math.sqrt(Math.random()) * 4.6
      pushSpark(angle, speed, 0, 0.008, 2.0, 0.024, 4, i % 3 !== 0)
    }
  } else {
    /* 金垂柳 */
    for (let i = 0; i < 96; i++) {
      const angle = (Math.PI * 2 * i) / 96 + Math.random() * 0.03
      const speed = 2.2 + Math.random() * 3.6
      pushSpark(angle, speed, 0, 0.0046, 2.0, 0.048, 6, false)
    }
  }
  if (sparks.length > MAX_SPARKS) sparks = sparks.slice(sparks.length - MAX_SPARKS)
}

function launchOne(kind?: FireworkKind): void {
  const x = width * (0.18 + Math.random() * 0.64)
  rockets.push({
    x,
    y: height + 10,
    vx: (Math.random() - 0.5) * 1.6,
    vy: -(8.6 + Math.random() * 2.4),
    targetY: height * (0.1 + Math.random() * 0.2),
    kind: kind ?? KINDS[Math.floor(Math.random() * KINDS.length)],
  })
  ensureLoop()
}

/* 成组绽放：扇形错开落点，高潮收尾多放一发 */
function launchShow(count = 6): void {
  for (let i = 0; i < count; i++) {
    window.setTimeout(() => launchOne(KINDS[i % 3]), i * 220)
  }
  ensureLoop()
}

function ensureLoop(): void {
  if (running) return
  running = true
  lastTime = performance.now()
  raf = requestAnimationFrame(frame)
}

function frame(now: number): void {
  if (!ctx) return
  const step = Math.min((now - lastTime) / 16.67, 2.2)
  lastTime = now
  ctx.clearRect(0, 0, width, height)

  /* 金箔、朱红纸屑与方孔小铜钱飘落 */
  for (const f of flakes) {
    f.phase += 0.02 * step
    f.y += f.speed * step
    f.x += Math.sin(f.phase) * f.sway * step
    f.angle += f.spin * step
    if (f.y > height + 10) {
      f.y = -10
      f.x = Math.random() * width
    }
    ctx.save()
    ctx.translate(f.x, f.y)
    ctx.rotate(f.angle)
    if (f.kind === 2) {
      const r = f.size * 1.55
      ctx.globalAlpha = 0.88
      ctx.fillStyle = '#e6b23c'
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#a86e12'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.fillStyle = theme.value === 'dark' ? '#1c0b0a' : '#fdf5e7'
      ctx.fillRect(-r * 0.36, -r * 0.36, r * 0.72, r * 0.72)
    } else {
      ctx.globalAlpha = 0.75
      ctx.fillStyle = f.kind === 1 ? '#e43d2f' : '#e8b846'
      ctx.fillRect(-f.size / 2, -f.size * 0.4, f.size, f.size * 0.8)
    }
    ctx.restore()
  }

  /* 火箭升空带细小金色星尾 */
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i]
    r.x += r.vx * step
    r.y += r.vy * step
    r.vy += 0.05 * step
    if (Math.random() < 0.65) {
      sparks.push({
        x: r.x,
        y: r.y,
        vx: (Math.random() - 0.5) * 0.6,
        vy: 0.5 + Math.random() * 0.6,
        life: 0.55,
        decay: 0.045,
        size: 1.2,
        shift: 0,
        gravity: 0,
        tail: 0,
        red: false,
      })
    }
    if (r.y <= r.targetY || r.vy >= -0.8) {
      explode(r.x, r.y, r.kind)
      rockets.splice(i, 1)
    }
  }

  /* 火星：精灵贴图按生命周期走色阶渐变 + 彗星尾迹 */
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]
    s.x += s.vx * step
    s.y += s.vy * step
    const damp = Math.pow(0.986, step)
    s.vx *= damp
    s.vy = s.vy * damp + s.gravity * step
    s.life -= s.decay * step
    if (s.life <= 0) {
      sparks.splice(i, 1)
      continue
    }
    const progress = 1 - s.life
    const arr = s.red ? redSprites : sprites
    const cores = s.red ? redCoreSprites : coreSprites
    const idx = Math.max(0, Math.min(LEVELS - 1, Math.round((progress * 0.85 + s.shift) * (LEVELS - 1))))
    const cIdx = Math.max(0, Math.min(cores.length - 1, Math.round(progress * (cores.length - 1))))
    const cSp = cores[cIdx]
    const flicker = s.life < 0.25 ? 0.75 + 0.25 * Math.sin(s.life * 80) : 1
    const alpha = Math.min(1, s.life * 2.8) * flicker
    /* 细如发丝的流光尾：等距微点渐缩渐隐 */
    const spd = Math.hypot(s.vx, s.vy) || 1
    const ux = s.vx / spd
    const uy = s.vy / spd
    for (let k = 7; k >= 1; k--) {
      const tx = s.x - ux * k * 1.9
      const ty = s.y - uy * k * 1.9
      const tr = (1.45 - k * 0.16) * (0.75 + s.life * 0.25)
      if (tr > 0.2 && cSp) {
        ctx.globalAlpha = alpha * (1 - k / 8) * 0.85
        ctx.drawImage(cSp, tx - tr, ty - tr, tr * 2, tr * 2)
      }
    }
    if (cSp) {
      const cr = 1.65 * (0.6 + s.life * 0.5)
      ctx.globalAlpha = alpha
      ctx.drawImage(cSp, s.x - cr, s.y - cr, cr * 2, cr * 2)
    }
    const halo = arr[idx]
    if (halo) {
      const hr = 4.5 + s.life * 4
      ctx.globalAlpha = alpha * 0.4
      ctx.drawImage(halo, s.x - hr, s.y - hr, hr * 2, hr * 2)
    }
  }

  /* 爆炸瞬间的柔光团，同样走预渲染贴图 */
  if (flashSprite) {
    for (let i = flashes.length - 1; i >= 0; i--) {
      const fl = flashes[i]
      fl.life -= 0.055 * step
      if (fl.life <= 0) {
        flashes.splice(i, 1)
        continue
      }
      const r = 40 + (1 - fl.life) * 110
      ctx.globalAlpha = fl.life * 0.85
      ctx.drawImage(flashSprite, fl.x - r, fl.y - r, r * 2, r * 2)
    }
  }
  ctx.globalAlpha = 1

  if (!flakes.length && !rockets.length && !sparks.length && !flashes.length) {
    running = false
    raf = 0
    ctx.clearRect(0, 0, width, height)
    return
  }
  raf = requestAnimationFrame(frame)
}

function onVisibility(): void {
  if (document.hidden) {
    cancelAnimationFrame(raf)
    running = false
    raf = 0
  } else if (flakes.length || rockets.length || sparks.length || flashes.length) {
    ensureLoop()
  }
}

function onFireworkClick(): void {
  launchShow(7)
}

function onFuClick(): void {
  window.clearTimeout(popTimer)
  fuPop.value = false
  requestAnimationFrame(() => {
    fuPop.value = true
    popTimer = window.setTimeout(() => {
      fuPop.value = false
    }, 520)
  })
  launchShow(6)
}

watch(theme, () => {
  buildSprites()
}, { flush: 'post' })

onMounted(() => {
  reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  buildSprites()
  resize()
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisibility)
  if (flakes.length) ensureLoop()
  if (!reducedMotion) {
    /* 开场依次放金菊、红牡丹、垂柳各一，展示花型 */
    introTimer = window.setTimeout(() => {
      launchOne('chrysanthemum')
      window.setTimeout(() => launchOne('peony'), 300)
      window.setTimeout(() => launchOne('willow'), 620)
    }, 650)
    loopTimer = window.setInterval(() => launchShow(2), 20000)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', onVisibility)
  window.clearTimeout(introTimer)
  window.clearInterval(loopTimer)
  window.clearTimeout(popTimer)
  cancelAnimationFrame(raf)
})
</script>

<template>
  <!-- 共享渐变定义，供灯笼与福字 SVG 复用 -->
  <svg class="ny-defs" aria-hidden="true">
    <defs>
      <radialGradient id="ny-red-body" cx="50%" cy="40%" r="62%">
        <stop offset="0%" stop-color="#ff6b4a" />
        <stop offset="45%" stop-color="#e02b1f" />
        <stop offset="100%" stop-color="#9b120c" />
      </radialGradient>
      <linearGradient id="ny-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff1b8" />
        <stop offset="35%" stop-color="#f3c95f" />
        <stop offset="70%" stop-color="#d49b2c" />
        <stop offset="100%" stop-color="#9c6812" />
      </linearGradient>
      <linearGradient id="ny-gold-text" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff6d2" />
        <stop offset="50%" stop-color="#f8d478" />
        <stop offset="100%" stop-color="#e2ab3f" />
      </linearGradient>
    </defs>
  </svg>

  <div v-if="bannerVisible" class="ny-banner">
    <div class="ny-banner-inner">
      <svg class="ny-banner-lantern" viewBox="0 0 24 32" width="16" height="22" aria-hidden="true">
        <line x1="12" y1="0" x2="12" y2="5" stroke="#f3c95f" stroke-width="1.6" />
        <rect x="6" y="5" width="12" height="3" rx="1" fill="#f3c95f" />
        <ellipse cx="12" cy="16" rx="10" ry="9" fill="#ffe3a3" />
        <path d="M9 7C6 12 6 20 9 25M15 7C18 12 18 20 15 25M12 7V25" stroke="#c8261d" stroke-width="1.2" fill="none" />
        <rect x="6" y="24" width="12" height="3" rx="1" fill="#f3c95f" />
        <path d="M12 27L15 31H9Z" fill="#ffe3a3" />
      </svg>
      <p class="ny-banner-text">{{ copy.newYear.bannerText }}</p>
      <button type="button" class="ny-fw-btn" @click="onFireworkClick">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <g stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
          </g>
          <circle cx="12" cy="12" r="2.2" fill="currentColor" />
        </svg>
        <span>{{ copy.newYear.fireworksBtn }}</span>
      </button>
      <button
        type="button"
        class="ny-banner-close"
        :aria-label="copy.newYear.dismissAria"
        :title="copy.newYear.dismissAria"
        @click="dismissBanner"
      >
        ×
      </button>
    </div>
  </div>

  <canvas ref="canvas" class="ny-fx-canvas" aria-hidden="true" />

  <!-- 首屏右上剪纸窗花水印 -->
  <svg class="ny-papercut" viewBox="0 0 200 200" aria-hidden="true">
    <g fill="none" stroke="currentColor">
      <circle cx="100" cy="100" r="96" stroke-width="2" />
      <circle cx="100" cy="100" r="90" stroke-width="1" />
      <circle cx="100" cy="100" r="72" stroke-width="1.2" stroke-dasharray="4 4" />
      <circle cx="100" cy="100" r="30" stroke-width="2" />
      <g v-for="i in 8" :key="i" :transform="`rotate(${(i - 1) * 45} 100 100)`">
        <path
          d="M100 28 C110 40 118 52 112 64 C108 71 102 70 100 62 C98 70 92 71 88 64 C82 52 90 40 100 28 Z"
          stroke-width="1.5"
        />
        <circle cx="100" cy="22" r="2" fill="currentColor" stroke="none" />
        <path d="M88 84 L100 70 L112 84 L100 96 Z" stroke-width="1.2" />
      </g>
      <path d="M88 100 H112 M100 88 V112" stroke-width="3" stroke-linecap="round" />
    </g>
  </svg>

  <!-- 两侧垂挂大红灯笼 -->
  <div class="ny-lantern ny-lantern-left" aria-hidden="true">
    <svg viewBox="0 0 120 210">
      <line x1="60" y1="0" x2="60" y2="14" stroke="#d49b2c" stroke-width="2.5" />
      <path d="M60 10 L69 20 L60 30 L51 20 Z" fill="url(#ny-gold)" />
      <path d="M38 27 H82 L86 39 H34 Z" fill="url(#ny-gold)" stroke="#8f5d10" stroke-width="1" />
      <ellipse cx="60" cy="85" rx="46" ry="48" fill="url(#ny-red-body)" />
      <g fill="none" stroke="#f6d16b" stroke-width="1.4" stroke-opacity="0.65">
        <path d="M60 37 V133" />
        <path d="M46 38 C35 60 35 110 46 132" />
        <path d="M74 38 C85 60 85 110 74 132" />
        <path d="M33 44 C15 65 15 105 33 126" />
        <path d="M87 44 C105 65 105 105 87 126" />
      </g>
      <circle cx="60" cy="85" r="20" fill="#b81810" stroke="url(#ny-gold)" stroke-width="2.5" />
      <text x="60" y="93" text-anchor="middle" font-size="22" font-weight="700" fill="url(#ny-gold-text)" font-family="STKaiti, KaiTi, serif">春</text>
      <path d="M34 129 H86 L82 141 H38 Z" fill="url(#ny-gold)" stroke="#8f5d10" stroke-width="1" />
      <g class="ny-tassel">
        <circle cx="60" cy="147" r="5" fill="url(#ny-gold)" />
        <rect x="53" y="152" width="14" height="6" rx="2" fill="url(#ny-gold)" />
        <g stroke="#d92d20" stroke-width="1.5" stroke-linecap="round">
          <path d="M55 158 L48 198" />
          <path d="M58 158 L55 201" />
          <path d="M60 158 V203" />
          <path d="M62 158 L65 201" />
          <path d="M65 158 L72 198" />
        </g>
      </g>
    </svg>
  </div>

  <div class="ny-lantern ny-lantern-right" aria-hidden="true">
    <svg viewBox="0 0 120 210">
      <line x1="60" y1="0" x2="60" y2="14" stroke="#d49b2c" stroke-width="2.5" />
      <path d="M60 10 L69 20 L60 30 L51 20 Z" fill="url(#ny-gold)" />
      <path d="M38 27 H82 L86 39 H34 Z" fill="url(#ny-gold)" stroke="#8f5d10" stroke-width="1" />
      <ellipse cx="60" cy="85" rx="46" ry="48" fill="url(#ny-red-body)" />
      <g fill="none" stroke="#f6d16b" stroke-width="1.4" stroke-opacity="0.65">
        <path d="M60 37 V133" />
        <path d="M46 38 C35 60 35 110 46 132" />
        <path d="M74 38 C85 60 85 110 74 132" />
        <path d="M33 44 C15 65 15 105 33 126" />
        <path d="M87 44 C105 65 105 105 87 126" />
      </g>
      <circle cx="60" cy="85" r="20" fill="#b81810" stroke="url(#ny-gold)" stroke-width="2.5" />
      <text x="60" y="93" text-anchor="middle" font-size="22" font-weight="700" fill="url(#ny-gold-text)" font-family="STKaiti, KaiTi, serif">福</text>
      <path d="M34 129 H86 L82 141 H38 Z" fill="url(#ny-gold)" stroke="#8f5d10" stroke-width="1" />
      <g class="ny-tassel">
        <circle cx="60" cy="147" r="5" fill="url(#ny-gold)" />
        <rect x="53" y="152" width="14" height="6" rx="2" fill="url(#ny-gold)" />
        <g stroke="#d92d20" stroke-width="1.5" stroke-linecap="round">
          <path d="M55 158 L48 198" />
          <path d="M58 158 L55 201" />
          <path d="M60 158 V203" />
          <path d="M62 158 L65 201" />
          <path d="M65 158 L72 198" />
        </g>
      </g>
    </svg>
  </div>

  <!-- 宽屏两侧竖挂春联（右为上联，左为下联） -->
  <div class="ny-couplet ny-couplet-right" aria-hidden="true">
    <span class="ny-couplet-cap" />
    <p class="ny-couplet-text">
      <span v-for="(ch, idx) in rightChars" :key="idx" class="ny-couplet-ch">{{ ch }}</span>
    </p>
    <span class="ny-couplet-knot" />
    <span class="ny-couplet-tassel" />
  </div>
  <div class="ny-couplet ny-couplet-left" aria-hidden="true">
    <span class="ny-couplet-cap" />
    <p class="ny-couplet-text">
      <span v-for="(ch, idx) in leftChars" :key="idx" class="ny-couplet-ch">{{ ch }}</span>
    </p>
    <span class="ny-couplet-knot" />
    <span class="ny-couplet-tassel" />
  </div>

  <!-- 右下角福字斗方，点击放烟花 -->
  <button
    type="button"
    class="ny-fu"
    :class="{ pop: fuPop }"
    :aria-label="copy.newYear.fuAria"
    :title="copy.newYear.fuAria"
    @click="onFuClick"
  >
    <span class="ny-fu-box">
      <span class="ny-fu-diamond" />
      <span class="ny-fu-char">福</span>
    </span>
    <span class="ny-fu-plaque">{{ copy.newYear.fuHint }}</span>
  </button>
</template>

<style scoped>
.ny-defs {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}

/* 新春祝福横幅 */
.ny-banner {
  position: relative;
  z-index: 30;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 214, 107, 0.22), transparent 70%),
    linear-gradient(90deg, #9e1410 0%, #c82319 28%, #d42c20 50%, #c82319 72%, #9e1410 100%);
  border-bottom: 2px solid #e7b84b;
  box-shadow: inset 0 1px 0 rgba(255, 224, 138, 0.45), 0 3px 14px rgba(168, 24, 16, 0.22);
  color: #ffe8ad;
}

.ny-banner::before,
.ny-banner::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 140px;
  pointer-events: none;
  background-image: radial-gradient(circle at 14px 50%, transparent 8px, rgba(255, 222, 130, 0.22) 8.5px, rgba(255, 222, 130, 0.22) 10px, transparent 10.5px);
  background-size: 34px 28px;
  opacity: 0.7;
}

.ny-banner::before {
  left: 12px;
  mask-image: linear-gradient(to right, #000, transparent);
}

.ny-banner::after {
  right: 12px;
  mask-image: linear-gradient(to left, #000, transparent);
}

.ny-banner-inner {
  position: relative;
  z-index: 1;
  max-width: var(--page-max);
  margin: 0 auto;
  padding: 7px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.ny-banner-lantern {
  flex: 0 0 auto;
}

.ny-banner-text {
  font-family: 'STKaiti', 'KaiTi', 'Noto Serif SC', 'Songti SC', serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: #ffeaae;
  text-shadow: 0 1px 2px rgba(90, 10, 5, 0.55);
  text-align: center;
}

.ny-fw-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 6px;
  padding: 2px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 222, 130, 0.72);
  background: rgba(255, 219, 112, 0.14);
  color: #ffe9ae;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.6;
  white-space: nowrap;
  transition: background-color 150ms linear, transform 150ms ease;
}

.ny-fw-btn:hover {
  background: rgba(255, 219, 112, 0.28);
  transform: translateY(-1px);
}

.ny-banner-close {
  margin-left: 2px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-size: 16px;
  line-height: 1;
  color: rgba(255, 234, 174, 0.82);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ny-banner-close:hover {
  background: rgba(255, 222, 130, 0.18);
  color: #fff3cf;
}

/* 动效画布与窗花水印 */
.ny-fx-canvas {
  position: fixed;
  inset: 0;
  z-index: 40;
  pointer-events: none;
}

.ny-papercut {
  position: fixed;
  top: 120px;
  right: -10px;
  width: 420px;
  height: 420px;
  z-index: 0;
  pointer-events: none;
  color: #d92d20;
  opacity: 0.13;
}

/* 悬挂红灯笼 */
.ny-lantern {
  position: fixed;
  top: 0;
  z-index: 35;
  width: 92px;
  pointer-events: none;
  transform-origin: 50% 0;
  filter: drop-shadow(0 8px 16px rgba(178, 24, 16, 0.28));
  animation: ny-sway 5.6s ease-in-out infinite;
}

.ny-lantern svg {
  display: block;
  width: 100%;
  height: auto;
}

.ny-lantern-left {
  left: 26px;
}

.ny-lantern-right {
  right: 26px;
  animation-delay: -2.8s;
}

.ny-tassel {
  transform-origin: 60px 147px;
  animation: ny-tassel-sway 3.4s ease-in-out infinite;
}

@keyframes ny-sway {
  0%,
  100% {
    transform: rotate(-2.4deg);
  }
  50% {
    transform: rotate(2.4deg);
  }
}

@keyframes ny-tassel-sway {
  0%,
  100% {
    transform: rotate(-3deg);
  }
  50% {
    transform: rotate(3deg);
  }
}

/* 竖挂春联 */
.ny-couplet {
  position: fixed;
  top: 50%;
  transform: translateY(-46%);
  z-index: 14;
  width: 54px;
  padding: 14px 0 12px;
  border-radius: 6px;
  border: 1.5px solid #e8bd57;
  background: linear-gradient(180deg, #d92d20, #b01710 75%, #98110b);
  box-shadow:
    inset 0 0 0 3px rgba(155, 18, 12, 0.9),
    inset 0 0 0 4px rgba(243, 201, 95, 0.55),
    0 10px 26px rgba(160, 20, 12, 0.26);
  display: none;
  flex-direction: column;
  align-items: center;
  pointer-events: none;
}

.ny-couplet-right {
  right: 32px;
}

.ny-couplet-left {
  left: 32px;
}

.ny-couplet-cap {
  width: 18px;
  height: 4px;
  border-radius: 2px;
  background: linear-gradient(90deg, #d49b2c, #ffe39a, #d49b2c);
  margin-bottom: 12px;
}

.ny-couplet-text {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin: 0;
  font-family: 'STKaiti', 'KaiTi', 'Noto Serif SC', 'Songti SC', serif;
  font-size: 25px;
  font-weight: 700;
  line-height: 1.1;
  color: #ffe596;
  text-shadow: 0 1px 2px rgba(85, 8, 4, 0.65);
}

.ny-couplet-ch {
  display: block;
  text-align: center;
}

.ny-couplet-knot {
  margin-top: 14px;
  width: 14px;
  height: 14px;
  transform: rotate(45deg);
  border: 2px solid #f3c95f;
  background: #b81810;
}

.ny-couplet-tassel {
  margin-top: 5px;
  width: 8px;
  height: 30px;
  border-radius: 0 0 4px 4px;
  background: linear-gradient(180deg, #f3c95f 0 5px, #e43d2f 5px);
}

/* 福字斗方 */
.ny-fu {
  position: fixed;
  left: 22px;
  bottom: 20px;
  z-index: 32;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  touch-action: manipulation;
}

.ny-fu-box {
  position: relative;
  display: block;
  width: 88px;
  height: 88px;
  transition: transform 220ms ease;
}

.ny-fu:hover .ny-fu-box {
  transform: translateY(-3px) scale(1.04);
}

.ny-fu-diamond {
  position: absolute;
  inset: 10px;
  transform: rotate(45deg);
  border-radius: 8px;
  background: radial-gradient(circle at 35% 30%, #ef3b2b, #b3160e 80%);
  border: 2px solid #f3c95f;
  box-shadow:
    inset 0 0 0 4px #b3160e,
    inset 0 0 0 5.5px rgba(243, 201, 95, 0.85),
    0 8px 20px rgba(175, 24, 15, 0.35);
}

.ny-fu-char {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'STKaiti', 'KaiTi', 'Noto Serif SC', serif;
  font-size: 36px;
  font-weight: 700;
  color: #ffe38c;
  text-shadow: 0 1px 0 #7d0d08, 0 0 10px rgba(255, 214, 102, 0.35);
}

.ny-fu-plaque {
  padding: 2px 9px;
  border-radius: 4px;
  border: 1px solid rgba(243, 201, 95, 0.75);
  background: linear-gradient(180deg, #7a2117, #56140d);
  color: #ffe08f;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  box-shadow: 0 3px 8px rgba(110, 20, 12, 0.2);
}

.ny-fu.pop .ny-fu-box {
  animation: ny-fu-pop 500ms ease;
}

@keyframes ny-fu-pop {
  0% {
    transform: scale(1) rotate(0);
  }
  30% {
    transform: scale(1.16) rotate(-6deg);
  }
  65% {
    transform: scale(0.96) rotate(4deg);
  }
  100% {
    transform: scale(1) rotate(0);
  }
}

@media (min-width: 1500px) {
  .ny-couplet {
    display: flex;
  }
}

@media (max-width: 1560px) {
  .ny-lantern {
    width: 68px;
  }

  .ny-lantern-left {
    left: 8px;
  }

  .ny-lantern-right {
    right: 8px;
  }
}

@media (max-width: 900px) {
  .ny-lantern {
    width: 52px;
    opacity: 0.92;
  }

  .ny-lantern-left {
    left: 2px;
  }

  .ny-lantern-right {
    right: 2px;
  }

  .ny-papercut {
    width: 300px;
    height: 300px;
    right: -70px;
    opacity: 0.1;
  }
}

@media (max-width: 640px) {
  .ny-banner-inner {
    position: relative;
    padding: 8px 38px 8px 14px;
    gap: 8px;
    justify-content: space-between;
  }

  .ny-banner-close {
    position: absolute;
    right: 8px;
    top: 50%;
    margin: 0;
    transform: translateY(-50%);
  }

  .ny-banner-lantern {
    display: none;
  }

  .ny-banner-text {
    font-size: 11.5px;
    letter-spacing: 0;
    flex: 0 1 auto;
    text-align: left;
  }

  .ny-fw-btn {
    margin-left: 0;
    padding: 1px 8px;
    font-size: 11px;
  }

  .ny-lantern {
    display: none;
  }

  .ny-fu {
    left: 12px;
    bottom: 12px;
  }

  .ny-fu-box {
    width: 62px;
    height: 62px;
  }

  .ny-fu-diamond {
    inset: 8px;
    border-radius: 6px;
  }

  .ny-fu-char {
    font-size: 25px;
  }

  .ny-fu-plaque {
    display: none;
  }
}
</style>
