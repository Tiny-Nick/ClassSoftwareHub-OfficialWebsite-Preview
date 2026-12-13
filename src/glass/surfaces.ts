/* 把站点里既有的“面”升级成液态玻璃：不新增 DOM，不改组件模板，
   只按一份选择器清单给元素挂上 .glass，并做三件事：
   1) 画边光贴图（paintRim）——--lg-rim + data-rim；
   2) 在 Chromium 上装背景透镜（fitBackdropLens）——真正的边缘折射与色散；
   3) 跟随指针更新 --lg-x/--lg-y，供 .glass::after 的高光使用。

   性能约束（这版重点）：
   - 贴图与滤镜都做了尺寸分桶与共享（见 lens.ts / rim.ts），首屏不再为每张卡建一套图；
   - 只有进入视口附近的面才画图、装透镜，滚出视口就释放滤镜，长列表滚动不堆图层；
   - 指针高光改成一个委托监听 + rAF 节流，不再给每个玻璃挂 pointermove；
   - 关闭开关时整体停掉，DOM 上不残留 .glass、滤镜与贴图。 */

import { clearLenses, fitBackdropLens, GLASS, refractsBackdrop } from './lens'
import { paintRim } from './rim'

/** 参与玻璃化的面：页头、卡片、按钮、筛选条、详情面板、空状态页。 */
const SELECTOR = [
  '.head-row',
  '.glass-toggle',
  '.theme',
  '.lang',
  '.repo-row',
  '.repo-embed',
  '.c-card',
  '.jump-chip',
  '.tool-card',
  '.feat-card',
  '.shot-frame',
  '.platform',
  '.hub-band',
  '.chan-chip',
  '.explain',
  '.others',
  '.other',
  '.loadfail',
  '.cl-filters',
  '.cl-item',
  '.cl-detail',
  '.cl-tab',
  '.cl-input',
  '.nf',
  '.moved',
  '.btn-solid',
  '.btn-ghost',
].join(',')

/** 控件类玻璃：边光沿上下两条边走，外面再补一圈极淡的发丝线（glisse 的 field 玻璃）。 */
const CONTROLS = /(^|\s)(glass-toggle|theme|lang|jump-chip|chan-chip|cl-tab|btn-solid|btn-ghost)(\s|$)/

const STILL = 140
const VAST = 260_000
/** 视口外多远的玻璃释放透镜：太远会看到边缘折射“突然出现”，太近又释放不及时。 */
const NEAR = '320px 0px'

const reduceTransparency = window.matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)')

interface Attachment {
  resize: ResizeObserver
  paint: () => void
  fit: () => void
  detach: () => void
}

const attached = new Map<HTMLElement, Attachment>()

const idleCallback = typeof window.requestIdleCallback === 'function'

function schedule(callback: () => void): number {
  return idleCallback ? window.requestIdleCallback(callback, { timeout: 500 }) : window.setTimeout(callback, 48)
}

function cancel(handle: number): void {
  if (!handle) return
  if (idleCallback) window.cancelIdleCallback(handle)
  else window.clearTimeout(handle)
}

let viewport: IntersectionObserver | null = null

/* ---------- 滚动状态：滚动中不建、也不求值位移滤镜 ---------- */

let scrolling = false
let scrollTimer = 0
const fitQueue = new Set<HTMLElement>()

function onScroll(): void {
  if (!started) return
  if (!scrolling) {
    scrolling = true
    // 只在进入滚动时写一次属性，后续 scroll 事件不再触发全页样式重算。
    document.documentElement.setAttribute('data-glass-scroll', '')
  }
  window.clearTimeout(scrollTimer)
  scrollTimer = window.setTimeout(() => {
    scrolling = false
    document.documentElement.removeAttribute('data-glass-scroll')
    for (const el of [...fitQueue]) {
      fitQueue.delete(el)
      if (attached.has(el)) attached.get(el)?.fit()
    }
  }, 160)
}

/* ---------- 指针高光：一个委托监听 + 一帧一次 ---------- */

let pointerFrame = 0
let lastPointer: PointerEvent | null = null

function flushPointer(): void {
  pointerFrame = 0
  const event = lastPointer
  lastPointer = null
  if (!event) return
  const target = event.target instanceof Element ? event.target : null
  const el = target?.closest<HTMLElement>('.glass')
  if (!el || !attached.has(el)) return
  const box = el.getBoundingClientRect()
  if (!box.width || !box.height) return
  el.style.setProperty('--lg-x', `${((event.clientX - box.left) / box.width) * 100}%`)
  el.style.setProperty('--lg-y', `${((event.clientY - box.top) / box.height) * 100}%`)
}

function onPointerMove(event: PointerEvent): void {
  lastPointer = event
  if (pointerFrame) return
  pointerFrame = requestAnimationFrame(flushPointer)
}

/* ---------- 挂载与卸载 ---------- */

function attach(el: HTMLElement): void {
  if (attached.has(el) || !el.isConnected || el.closest('[data-glass-skip]')) return
  el.classList.add('glass')
  if (CONTROLS.test(el.className)) el.dataset.role = 'control'

  let release: (() => void) | null = null
  let still = 0
  let idle = 0
  let near = false

  const paint = () => paintRim(el)

  const fit = () => {
    release?.()
    release = null
    el.removeAttribute('data-glass-bent')
    const box = el.getBoundingClientRect()
    const area = box.width * box.height
    // 比整屏还高的面板（如更新日志详情）不做背景模糊：背后的底本来就是渐变的，
    // 糊一层只是白烧 GPU；保留半透明底色与边光即可。
    el.toggleAttribute('data-glass-flat', area > 420_000)
    // 只有指甲盖大的小片（角标、jump chip）才退回实色：它们上面 12px 的模糊本来
    // 就看不出来，却要各建一个合成层。卡片与按钮一律保留底模糊，外观与旧版一致。
    const lite = area < 6_000
    el.classList.toggle('glass-lite', lite)
    if (lite || !near) {
      el.removeAttribute('data-glass-lit')
      return
    }
    el.setAttribute('data-glass-lit', '')
    if (!refractsBackdrop() || reduceTransparency.matches) return
    // 手机会把每块玻璃的位移贴图都交给软件光栅化，边缘折射收益小、开销大；
    // 窄屏只保留雾化、边光与指针高光，观感基本一致。
    if (window.innerWidth <= 720) return
    // 边缘折射要生成并实时求值 SVG 位移贴图，是整层里最贵的一步；
    // 只给真正看得见倒角的大面（平台卡、截图框、功能卡）做，窄条与列表项只留模糊。
    if (!box.width || !box.height || area < 60_000 || area > VAST) return
    // 滚动中只排队，等停下 160ms 再建滤镜，避免边滚边生成贴图。
    if (scrolling) {
      fitQueue.add(el)
      return
    }
    release = fitBackdropLens(el, GLASS)
    if (release) el.setAttribute('data-glass-bent', '')
  }

  const settle = () => {
    paint()
    fit()
  }

  const request = () => {
    window.clearTimeout(still)
    still = window.setTimeout(() => {
      still = 0
      cancel(idle)
      idle = schedule(settle)
    }, STILL)
  }

  const resize = new ResizeObserver(request)
  resize.observe(el)

  attached.set(el, {
    resize,
    paint,
    fit,
    detach: () => {
      resize.disconnect()
      window.clearTimeout(still)
      cancel(idle)
      release?.()
      el.classList.remove('glass')
      delete el.dataset.role
      el.removeAttribute('data-rim')
      el.removeAttribute('data-glass-bent')
      el.removeAttribute('data-glass-flat')
      el.removeAttribute('data-glass-lit')
      el.classList.remove('glass-lite')
      for (const name of ['--lg-rim', '--lg-filter', '--lg-x', '--lg-y']) el.style.removeProperty(name)
    },
  })

  // 进入视口附近才画：首屏先出结构，贴图与透镜在空闲时段补上。
  viewport?.observe(el)
  ;(el as HTMLElement & { _glassNear?: () => void; _glassFar?: () => void })._glassNear = () => {
    near = true
    el.setAttribute('data-glass-lit', '')
    request()
  }
  ;(el as HTMLElement & { _glassFar?: () => void })._glassFar = () => {
    near = false
    release?.()
    release = null
    el.removeAttribute('data-glass-bent')
    el.removeAttribute('data-glass-lit')
  }
}

function detach(el: HTMLElement): void {
  const record = attached.get(el)
  if (!record) return
  viewport?.unobserve(el)
  record.detach()
  attached.delete(el)
}

function sweep(): void {
  for (const el of [...attached.keys()]) if (!el.isConnected) detach(el)
  document.querySelectorAll<HTMLElement>(SELECTOR).forEach(attach)
}

function repaintAll(): void {
  for (const [el, glass] of attached) {
    if (!el.isConnected) {
      detach(el)
      continue
    }
    glass.paint()
    glass.fit()
  }
}

/* ---------- 启动 / 停止 ---------- */

let started = false
let mutations: MutationObserver | null = null
let themeWatch: MutationObserver | null = null
let resizeTimer = 0
let pending = 0

function bindViewport(): void {
  viewport?.disconnect()
  viewport = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement & { _glassNear?: () => void; _glassFar?: () => void }
        if (!attached.has(el)) continue
        if (entry.isIntersecting) el._glassNear?.()
        else el._glassFar?.()
      }
    },
    { rootMargin: NEAR },
  )
  for (const el of attached.keys()) viewport.observe(el)
}

/** 路由切换后补挂新视图里的玻璃（startGlass 只启动一次）。 */
export function syncGlass(): void {
  if (started) sweep()
}

/** 启动玻璃层：开关打开时调用，可反复启停。 */
export function startGlass(): void {
  if (started) return
  started = true

  bindViewport()
  sweep()

  // 异步内容（更新日志、构建列表）进来后补挂。
  mutations = new MutationObserver(() => {
    window.clearTimeout(pending)
    pending = window.setTimeout(sweep, 100)
  })
  mutations.observe(document.body, { childList: true, subtree: true })

  // 主题切换：边光颜色、透镜强度都要按新主题重画。
  let repaint = 0
  themeWatch = new MutationObserver(() => {
    window.clearTimeout(repaint)
    repaint = window.setTimeout(repaintAll, 60)
  })
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  // 字体换上来后尺寸会变，出图前重新量一次。
  document.fonts?.ready.then(repaintAll).catch(() => {})
  window.addEventListener('resize', onResize)
  window.addEventListener('load', onResize)
  document.addEventListener('pointermove', onPointerMove, { passive: true })
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
}

function onResize(): void {
  window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(sweep, 180)
}

/** 关闭玻璃层：摘掉所有类、滤镜、贴图与监听，页面回到原生实色外观。 */
export function stopGlass(): void {
  if (!started) return
  started = false

  document.removeEventListener('pointermove', onPointerMove)
  document.removeEventListener('scroll', onScroll, true)
  window.clearTimeout(scrollTimer)
  scrolling = false
  fitQueue.clear()
  document.documentElement.removeAttribute('data-glass-scroll')
  window.removeEventListener('resize', onResize)
  window.removeEventListener('load', onResize)
  if (pointerFrame) cancelAnimationFrame(pointerFrame)
  pointerFrame = 0
  lastPointer = null

  mutations?.disconnect()
  mutations = null
  themeWatch?.disconnect()
  themeWatch = null
  viewport?.disconnect()
  viewport = null
  window.clearTimeout(pending)
  window.clearTimeout(resizeTimer)

  for (const el of [...attached.keys()]) detach(el)
  attached.clear()
  clearLenses()

  // 兜底：清掉可能残留的类与内联变量（例如组件刚被移除、还未走到 detach）。
  document.querySelectorAll<HTMLElement>('.glass').forEach((el) => {
    el.classList.remove('glass')
    el.classList.remove('glass-lite')
    delete el.dataset.role
    el.removeAttribute('data-rim')
    el.removeAttribute('data-glass-bent')
    el.removeAttribute('data-glass-flat')
    el.removeAttribute('data-glass-lit')
    for (const name of ['--lg-rim', '--lg-filter', '--lg-x', '--lg-y']) el.style.removeProperty(name)
  })
}
