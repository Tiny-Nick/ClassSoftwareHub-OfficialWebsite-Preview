/* 主题：默认跟随系统，用户手动切换后记在本地，之后以本地为准。
   只改 <html data-theme>，颜色全部由 tokens.css 的变量切换完成，
   视图层不需要感知当前主题。 */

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

/* 首帧值优先取 html 上已由内联脚本写入的 data-theme，
   避免 Vue 启动后再改一次导致闪白 */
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

/* 新主题已经在遮罩下面生效，等它完成一次重绘再让遮罩淡出，
   这样淡出动画不会被那一次整页重绘拖住；
   定时器同时兜底：后台标签页 rAF 会停，节点也必须被清掉 */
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

/* 局部圆形扩散：圆内铺的是新主题的底色，盖满之后切换变量没有色差。
   整个过程只有 transform / opacity，不参与重排重绘，
   帧率由合成线程保证。 */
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

/* 系统主题监听常驻，是否生效由 followsSystem 判断，
   避免反复 add/remove 造成状态错乱 */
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

/* 回到跟随系统：清掉本地选择，立即对齐当前系统主题。
   目前界面只有一个切换按钮，没有独立的“跟随系统”入口，
   这个函数留给后续做成三态开关时直接用。 */
export function useSystemTheme(): void {
  followsSystem.value = true
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* 忽略存储异常 */
  }
  setTheme(systemTheme())
}
