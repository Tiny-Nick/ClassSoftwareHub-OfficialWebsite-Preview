<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

import { theme } from '../composables/useTheme'

const canvas = ref<HTMLCanvasElement | null>(null)

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  hue: number
}

let ctx: CanvasRenderingContext2D | null = null
let raf = 0
let dpr = 1
let width = 0
let height = 0
let running = false
let baseHue = 212
let particles: Particle[] = []

const MAX_PARTICLES = 320
const LIFE_DECAY = 0.02

function readHue(): number {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const m = /^#?([0-9a-f]{6})$/i.exec(raw)
    if (m) {
      const n = parseInt(m[1], 16)
      const r = ((n >> 16) & 255) / 255
      const g = ((n >> 8) & 255) / 255
      const b = (n & 255) / 255
      const max = Math.max(r, g, b)
      const min = Math.min(r, g, b)
      if (max === min) return 212
      const d = max - min
      let h = 0
      if (max === r) h = ((g - b) / d) % 6
      else if (max === g) h = (b - r) / d + 2
      else h = (r - g) / d + 4
      h = Math.round(h * 60)
      return h < 0 ? h + 360 : h
    }
  } catch {}
  return 212
}

/* 深浅色主题的强调色不同，切换后同步轨迹色相 */
watch(
  theme,
  () => {
    baseHue = readHue()
  },
  { flush: 'post' },
)

function resize(): void {
  const el = canvas.value
  if (!el) return
  /* 光点是模糊圆斑，1.25 倍足够清晰；高分屏整屏 canvas 的填充开销降一半。 */
  dpr = Math.min(window.devicePixelRatio || 1, 1.25)
  width = window.innerWidth
  height = window.innerHeight
  el.width = Math.round(width * dpr)
  el.height = Math.round(height * dpr)
  el.style.width = `${width}px`
  el.style.height = `${height}px`
  ctx = el.getContext('2d')
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

function onMove(e: PointerEvent): void {
  if (e.pointerType === 'touch') return
  if (particles.length < MAX_PARTICLES) {
    particles.push({
      x: e.clientX,
      y: e.clientY,
      vx: (Math.random() - 0.5) * 2.2,
      vy: (Math.random() - 0.5) * 2.2,
      size: Math.random() * 2.2 + 1.2,
      life: 0.9,
      hue: baseHue + Math.random() * 40,
    })
  }
  if (!running) {
    running = true
    raf = requestAnimationFrame(frame)
  }
}

function frame(): void {
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  const alive: Particle[] = []
  for (const p of particles) {
    p.life -= LIFE_DECAY
    if (p.life <= 0) continue
    p.x += p.vx
    p.y += p.vy
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fillStyle = `hsla(${p.hue},80%,65%,${p.life.toFixed(3)})`
    ctx.fill()
    alive.push(p)
  }
  particles = alive
  if (!particles.length) {
    running = false
    ctx.clearRect(0, 0, width, height)
    raf = 0
    return
  }
  raf = requestAnimationFrame(frame)
}

function onVisibility(): void {
  if (document.hidden) {
    particles = []
  }
}

function start(): void {
  if (window.matchMedia?.('(pointer: coarse)').matches) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  baseHue = readHue()
  resize()
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('resize', resize)
  document.addEventListener('visibilitychange', onVisibility)
}

function stop(): void {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('resize', resize)
  document.removeEventListener('visibilitychange', onVisibility)
  running = false
  particles = []
  cancelAnimationFrame(raf)
}

onMounted(start)
onBeforeUnmount(stop)
</script>

<template>
  <canvas ref="canvas" class="cursor-trail" aria-hidden="true" />
</template>

<style scoped>
.cursor-trail {
  position: fixed;
  inset: 0;
  z-index: 9999;
  pointer-events: none;
}
</style>
