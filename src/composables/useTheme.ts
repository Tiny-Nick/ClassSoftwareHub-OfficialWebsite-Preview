
import { nextTick, ref, watch } from 'vue'

export type Theme = 'light' | 'dark'

/* 存的是用户手动选择；没有值表示仍跟随系统 */
const STORAGE_KEY = 'csh-theme'

/* 与 tokens.css 的 --sweep-dur / --sweep-fade 保持一致 */
const SWEEP_DURATION = 520
const SWEEP_FADE = 200
const SWEEP_TAIL = 80
const SWEEP_SLACK = 220

function systemTheme(): Theme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function readStored(): Theme | null {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* 隐私模式下读不到，按跟随系统处理 */
  }
  return null
}

function initialTheme(): Theme {
  const attr = document.documentElement.dataset.theme
  if (attr === 'light' || attr === 'dark') return attr
  return readStored() ?? systemTheme()
}

export const theme = ref<Theme>(initialTheme())
/* 是否仍跟随系统：没有手动选择时为 true，系统变化会实时同步 */
export const followsSystem = ref<boolean>(readStored() === null)

/* 同步浏览器 UI（地址栏、表单控件）的配色 */
function syncChromeMeta(next: Theme): void {
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', next === 'dark' ? '#0e1319' : '#ffffff')
}

function applyTheme(next: Theme): void {
  document.documentElement.dataset.theme = next
  syncChromeMeta(next)
}

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false
}

/* 当前正在跑的扩散层与两个定时器：兜底切主题、兜底移除节点 */
let mediaQuery: MediaQueryList | null = null
let sweepEl: HTMLDivElement | null = null
let sweepGuard = 0
let sweepRemoval = 0

function dropSweep(): void {
  window.clearTimeout(sweepGuard)
  window.clearTimeout(sweepRemoval)
  sweepEl?.remove()
  sweepEl = null
}

function fadeOutSweep(el: HTMLDivElement): void {
  if (el !== sweepEl) return
  sweepRemoval = window.setTimeout(() => {
    if (el === sweepEl) {
      el.remove()
      sweepEl = null
    }
  }, SWEEP_FADE + SWEEP_TAIL + SWEEP_SLACK)

  void nextTick(() => {
    if (el !== sweepEl) return
    window.requestAnimationFrame(() => {
      if (el !== sweepEl) return
      window.requestAnimationFrame(() => {
        if (el !== sweepEl) return
        el.classList.add('is-done')
        window.clearTimeout(sweepRemoval)
        sweepRemoval = window.setTimeout(() => {
          if (el === sweepEl) {
            el.remove()
            sweepEl = null
          }
        }, SWEEP_FADE + SWEEP_TAIL)
      })
    })
  })
}

export function setTheme(next: Theme, origin?: { x: number; y: number }): void {
  if (next === theme.value) return

  if (prefersReducedMotion() || typeof document === 'undefined') {
    dropSweep()
    theme.value = next
    return
  }

  dropSweep()

  const viewW = window.innerWidth
  const viewH = window.innerHeight
  const x = origin?.x ?? viewW / 2
  const y = origin?.y ?? viewH / 2
  const radius = Math.ceil(Math.hypot(Math.max(x, viewW - x), Math.max(y, viewH - y)))

  const el = document.createElement('div')
  el.className = 'theme-sweep'
  el.setAttribute('aria-hidden', 'true')
  el.style.left = `${Math.round(x - radius)}px`
  el.style.top = `${Math.round(y - radius)}px`
  el.style.width = `${radius * 2}px`
  el.style.height = `${radius * 2}px`
  document.body.appendChild(el)
  sweepEl = el

  /* 先提交一次 scale(0)，再加类，过渡才会从圆心开始 */
  void el.offsetWidth
  el.classList.add('is-active')

  let swapped = false
  const swap = (): void => {
    if (swapped) return
    swapped = true
    window.clearTimeout(sweepGuard)
    el.removeEventListener('transitionend', onEnd)
    theme.value = next
    fadeOutSweep(el)
  }
  const onEnd = (event: TransitionEvent): void => {
    if (event.propertyName === 'transform') swap()
  }
  el.addEventListener('transitionend', onEnd)
  sweepGuard = window.setTimeout(swap, SWEEP_DURATION + 60)
}

function onSystemChange(): void {
  if (!followsSystem.value) return
  const next = systemTheme()
  if (next === theme.value) return
  theme.value = next
}

export function initTheme(): void {
  applyTheme(theme.value)
  if (typeof window === 'undefined' || !window.matchMedia) return
  mediaQuery ??= window.matchMedia('(prefers-color-scheme: dark)')
  mediaQuery.addEventListener('change', onSystemChange)
}

watch(theme, (next) => {
  applyTheme(next)
})

export function toggleTheme(origin?: { x: number; y: number }): void {
  const next: Theme = theme.value === 'dark' ? 'light' : 'dark'
  /* 手动选择即脱离系统跟随，并记住这次选择 */
  followsSystem.value = false
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    /* 存不下不影响本次切换 */
  }
  setTheme(next, origin)
}

export function useSystemTheme(): void {
  followsSystem.value = true
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 忽略存储异常 */
  }
  setTheme(systemTheme())
}
