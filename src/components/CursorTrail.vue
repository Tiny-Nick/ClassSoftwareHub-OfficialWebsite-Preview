<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

/* 轻量鼠标拖尾：一串很小的圆点跟随指针渐隐。
   只在精细指针 + 允许动效时启用；触屏与 reduced-motion 直接关闭。 */
const canvas = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let raf = 0
let dpr = 1
let width = 0
let height = 0
let running = false
let idleTimer = 0
let color = '37, 99, 235'

interface Dot {
  x: number
  y: number
}

const COUNT = 12
const dots: Dot[] = []

function readAccent(): string {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
    const m = /^#?([0-9a-f]{6})$/i.exec(raw)
    if (m) {
      const n = parseInt(m[1], 16)
      return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
    }
    if (raw.startsWith('rgb')) {
      const nums = raw.match(/\d+/g)
      if (nums && nums.length >= 3) return `${nums[0]}, ${nums[1]}, ${nums[2]}`
    }
  } catch {}
  return '37, 99, 235'
}

function resize(): void {
  const el = canvas.value
  if (!el) return
  dpr = Math.min(window.devicePixelRatio || 1, 2)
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
  const head = dots[0]
  if (!head) {
    for (let i = 0; i < COUNT; i += 1) dots.push({ x: e.clientX, y: e.clientY })
  }
  dots[0].x = e.clientX
  dots[0].y = e.clientY
  color = readAccent()
  if (!running) {
    running = true
    raf = requestAnimationFrame(frame)
  }
  window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => { running = false }, 900)
}

function frame(): void {
  if (!running) {
    raf = 0
    const el = canvas.value
    if (el && ctx) ctx.clearRect(0, 0, width, height)
    return
  }
  if (!ctx) return
  ctx.clearRect(0, 0, width, height)
  for (let i = 1; i < dots.length; i += 1) {
    const prev = dots[i - 1]
    const cur = dots[i]
    cur.x += (prev.x - cur.x) * 0.35
    cur.y += (prev.y - cur.y) * 0.35
  }
  for (let i = dots.length - 1; i >= 0; i -= 1) {
    const p = dots[i]
    const t = 1 - i / dots.length
    const radius = 0.9 + t * 2.1
    ctx.beginPath()
    ctx.fillStyle = `rgba(${color}, ${(t * 0.16).toFixed(3)})`
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  raf = requestAnimationFrame(frame)
}

function start(): void {
  if (window.matchMedia?.('(pointer: coarse)').matches) return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  resize()
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('resize', resize)
}

function stop(): void {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('resize', resize)
  window.clearTimeout(idleTimer)
  running = false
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
  z-index: 60;
  pointer-events: none;
  mix-blend-mode: multiply;
}

:global([data-theme='dark']) .cursor-trail {
  mix-blend-mode: screen;
}
</style>
