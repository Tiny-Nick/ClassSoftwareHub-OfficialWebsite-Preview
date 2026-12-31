<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import iconUrl from '../assets/icon.png'
import shotHero from '../assets/shot-hero.webp'
import { GitHubIcon } from '../components/icons'
import { latestRelease } from '../composables/useGithubRelease'
import { clearRevealEl, reveal } from '../composables/useReveal'
import { copy } from '../content/copy'
import { useSeo } from '../composables/useSeo'
import { matchMd } from '../utils/markdown'

const TYPED = '让课堂管理更轻松'
const typedText = ref('')
const typingDone = ref(false)
const runIndex = ref(0)
const runDone = ref(false)
const runWrap = ref<HTMLSpanElement | null>(null)
const toolsTrack = ref<HTMLElement | null>(null)
const toolsOffset = ref(0)
const activeRuns = ref(new Set<number>())
const pausedRuns = ref(new Set<number>())
const toolsPaused = ref(false)
const thanksOpen = ref(false)
const thanksTrigger = ref<HTMLButtonElement | null>(null)

const heroShot = shotHero

let typeTimer: number | undefined
let cycleTimer: number | undefined
let toolsRaf = 0
let toolsLastTime = 0
let typingGeneration = 0

useSeo(
  () => copy.meta.pages.home.title,
  () => copy.meta.pages.home.description,
)

const versionText = computed(() => latestRelease.value?.tagName || '')
const previewText = computed(() => latestRelease.value?.previewTag || '')

const runLabel = computed(() => {
  const label = versionText.value || copy.app.meta
  const sep = label.includes('·') ? '  ' : ' · '
  const pv = previewText.value ? `${sep}${previewText.value}` : ''
  const plain = TYPED.replace(/\s+/g, ' ').trim()
  return `${plain}${sep}${label}${pv}   ·   ${plain}${sep}${label}${pv}   ·   `
})

const brief = computed(() => latestRelease.value?.brief.slice(0, 4) ?? [])

function prefersReduced(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function startTyping(): void {
  window.clearTimeout(typeTimer)
  window.clearTimeout(cycleTimer)
  const gen = ++typingGeneration
  typedText.value = ''
  typingDone.value = false
  if (prefersReduced()) {
    typedText.value = TYPED
    typingDone.value = true
    return
  }
  let i = 0
  const step = (): void => {
    if (gen !== typingGeneration) return
    typedText.value = TYPED.slice(0, i + 1)
    i += 1
    if (i < TYPED.length) {
      typeTimer = window.setTimeout(step, 70)
    } else {
      typingDone.value = true
    }
  }
  step()
  cycleTimer = window.setTimeout(startTyping, 11000)
}

function runEnter(id: number): void {
  activeRuns.value.add(id)
}

function runLeave(id: number): void {
  activeRuns.value.delete(id)
}

function runTogglePause(id: number, ev?: MouseEvent): void {
  ev?.stopPropagation()
  if (pausedRuns.value.has(id)) {
    pausedRuns.value.delete(id)
  } else {
    pausedRuns.value.add(id)
  }
}

function isRunPaused(id: number): boolean {
  return pausedRuns.value.has(id)
}

/* 内置工具横向自动滚动：悬停暂停，可拖拽浏览 */
function toolsStep(now: number): void {
  if (toolsLastTime && !toolsPaused.value && toolsTrack.value) {
    const dt = Math.min(64, now - toolsLastTime)
    toolsOffset.value -= dt * 0.045
    const el = toolsTrack.value
    const singleWidth = el.scrollWidth / 2
    if (singleWidth > 0 && -toolsOffset.value >= singleWidth) {
      toolsOffset.value += singleWidth
    }
  }
  toolsLastTime = now
  toolsRaf = requestAnimationFrame(toolsStep)
}

let dragStartX = 0
let dragStartOffset = 0
let draggingTools = false

function toolsPointerDown(ev: PointerEvent): void {
  draggingTools = true
  dragStartX = ev.clientX
  dragStartOffset = toolsOffset.value
  toolsPaused.value = true
}

function toolsPointerMove(ev: PointerEvent): void {
  if (!draggingTools) return
  toolsOffset.value = dragStartOffset + (ev.clientX - dragStartX)
  const el = toolsTrack.value
  if (!el) return
  const singleWidth = el.scrollWidth / 2
  if (singleWidth > 0) {
    while (toolsOffset.value > 0) toolsOffset.value -= singleWidth
    while (-toolsOffset.value >= singleWidth) toolsOffset.value += singleWidth
  }
}

function toolsPointerUp(): void {
  if (!draggingTools) return
  draggingTools = false
  toolsPaused.value = false
}

function openThanks(): void {
  thanksOpen.value = true
}

function closeThanks(): void {
  thanksOpen.value = false
  thanksTrigger.value?.focus()
}

function onGlobalKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    if (thanksOpen.value) closeThanks()
  }
}

function openWeb(): void {
  const line = Math.random() < 0.5 ? copy.web.lines[0] : copy.web.lines[1]
  window.open(line.url, '_blank', 'noopener,noreferrer')
}

function primaryDownload(): void {
  window.location.href = '/download'
}

function animClass(id: string): string {
  return activeRuns.value.has(id) ? 'is-running' : ''
}

onMounted(() => {
  startTyping()
  if (!prefersReduced()) {
    toolsRaf = requestAnimationFrame(toolsStep)
  }
  document.addEventListener('keydown', onGlobalKey)
  runDone.value = true
  runWrap.value?.classList.add('is-ready')
})

onBeforeUnmount(() => {
  window.clearTimeout(typeTimer)
  window.clearTimeout(cycleTimer)
  cancelAnimationFrame(toolsRaf)
  document.removeEventListener('keydown', onGlobalKey)
  typingGeneration += 1
})
</script>

<template>
  <div class="home-page">
    <section class="hero section-wrap">
      <div class="hero-copy">
        <div ref="reveal" class="reveal hero-eyebrow">
          <img class="hero-mini-icon" :src="iconUrl" :alt="copy.hero.iconAlt" width="18" height="18" />
          <span>{{ copy.app.subtitle }}</span>
          <span v-if="versionText" class="ver-pill">{{ versionText }}</span>
        </div>

        <h1 class="hero-title">
          <span class="hero-title-line">{{ copy.hero.titlePre }}</span>
          <span class="hero-title-line">
            <span class="hero-title-hl">{{ copy.hero.titleHl }}</span>
          </span>
        </h1>

        <p class="hero-lede">{{ copy.hero.lede }}</p>

        <div class="hero-actions">
          <button type="button" class="btn-primary btn-lg" @click="primaryDownload">
            <span>{{ copy.hero.primaryAction }}</span>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
          </button>
          <button type="button" class="btn-secondary btn-lg" @click="openWeb">
            {{ copy.hero.webAction }}
          </button>
          <a class="btn-ghost btn-lg" :href="copy.hero.repoUrl" target="_blank" rel="noopener noreferrer">
            <GitHubIcon :size="15" />
            <span>{{ copy.hero.githubAction }}</span>
          </a>
        </div>

        <div class="hero-run-wrap" ref="runWrap">
          <div class="hero-run-inner">
            <span class="hero-run-typed">
              {{ typedText }}<span class="hero-run-caret" :class="{ done: typingDone }" />
            </span>
          </div>
        </div>
      </div>

      <div ref="reveal" class="reveal hero-visual">
        <div class="shot-frame hero-shot-frame">
          <div class="shot-bar" aria-hidden="true">
            <span class="shot-dots"><i /><i /><i /></span>
            <span class="shot-url">classsoftwarehub.cn</span>
          </div>
          <img class="shot-img" :src="heroShot" :alt="copy.hero.shotCaption" fetchpriority="high" />
        </div>
        <p class="shot-caption">{{ copy.hero.shotCaption }}</p>
      </div>
    </section>

    <!-- 特性概览 -->
    <section class="section-wrap block" :aria-label="copy.features.aria">
      <div ref="reveal" class="reveal section-head">
        <h2 class="section-title">{{ copy.features.title }}</h2>
      </div>
      <div class="feature-grid">
        <article
          v-for="(item, idx) in copy.features.items"
          :key="item.title"
          ref="reveal"
          class="reveal feature-card"
          :style="{ '--reveal-delay': `${(idx % 3) * 55}ms` }"
        >
          <div class="feature-icon" aria-hidden="true">
            <svg v-if="item.icon === 'apps'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
              <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
              <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
              <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
            </svg>
            <svg v-else-if="item.icon === 'ai'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l1.8 4.8L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.7z" />
              <path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
            </svg>
            <svg v-else-if="item.icon === 'download'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" />
              <path d="M5 19h14" />
            </svg>
            <svg v-else-if="item.icon === 'clean'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M14 3l7 7-9 9H5v-7z" />
              <path d="M11 6l7 7" />
            </svg>
            <svg v-else-if="item.icon === 'class'" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="4" width="18" height="12" rx="2" />
              <path d="M8 20h8M12 16v4M7.5 10h9" />
            </svg>
            <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3l7.5 3v5.5c0 4.8-3.2 8-7.5 9.5-4.3-1.5-7.5-4.7-7.5-9.5V6z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <h3 class="feature-title">{{ item.title }}</h3>
          <p class="feature-text">{{ item.text }}</p>
        </article>
      </div>
    </section>

    <!-- 主要功能详解（首页由上到下顺序） -->
    <section class="section-wrap block" :aria-label="copy.featureDetail.aria">
      <div ref="reveal" class="reveal section-head">
        <h2 class="section-title">{{ copy.featureDetail.title }}</h2>
      </div>
      <div class="detail-list">
        <article
          v-for="item in copy.featureDetail.items"
          :key="item.title"
          ref="reveal"
          class="reveal detail-row"
          :class="{ 'is-flip': item.flip }"
        >
          <div class="detail-copy">
            <p class="detail-kicker">{{ item.kicker }}</p>
            <h3 class="detail-title">{{ item.title }}</h3>
            <p class="detail-text">{{ item.text }}</p>
          </div>
          <figure class="detail-shot">
            <div class="shot-frame">
              <img class="shot-img" :src="item.image" :alt="item.alt" loading="lazy" />
            </div>
            <figcaption class="shot-caption">{{ item.alt }}</figcaption>
          </figure>
        </article>
      </div>
    </section>

    <!-- 首页入口 -->
    <section class="section-wrap block">
      <div ref="reveal" class="reveal quickstart">
        <div class="quickstart-copy">
          <p class="detail-kicker">{{ copy.detail.kicker }}</p>
          <h2 class="detail-title">{{ copy.detail.title }}</h2>
          <p class="detail-text">{{ copy.detail.text }}</p>
          <ul class="quickstart-points">
            <li v-for="p in copy.detail.points" :key="p">{{ p }}</li>
          </ul>
        </div>
        <figure class="detail-shot">
          <div class="shot-frame">
            <img class="shot-img" :src="heroShot" :alt="copy.detail.shotCaption" loading="lazy" />
          </div>
          <figcaption class="shot-caption">{{ copy.detail.shotCaption }}</figcaption>
        </figure>
      </div>
    </section>

    <!-- 内置工具自动滚动带（悬停暂停） -->
    <section class="block tools-section" :aria-label="copy.tools.title">
      <div class="section-wrap">
        <div ref="reveal" class="reveal section-head tools-head">
          <h2 class="section-title">{{ copy.tools.title }}</h2>
          <p class="tools-note">{{ copy.tools.note }}</p>
        </div>
      </div>
      <div
        class="tools-viewport"
        @mouseenter="toolsPaused = true"
        @mouseleave="toolsPaused = false; toolsPointerUp()"
        @pointerdown="toolsPointerDown"
        @pointermove="toolsPointerMove"
        @pointerup="toolsPointerUp"
        @pointercancel="toolsPointerUp"
      >
        <div ref="toolsTrack" class="tools-track" :style="{ transform: `translate3d(${toolsOffset}px, 0, 0)` }">
          <div
            v-for="round in 2"
            :key="round"
            class="tools-set"
            :aria-hidden="round === 2"
          >
            <article v-for="tool in copy.tools.items" :key="`${round}-${tool.name}`" class="tool-card">
              <span class="tool-cat">{{ tool.cat }}</span>
              <h3 class="tool-name">{{ tool.name }}</span>
              <p class="tool-desc">{{ tool.desc }}</p>
            </article>
          </div>
        </div>
      </div>
    </section>

    <!-- 更新速览 -->
    <section class="section-wrap block">
      <div ref="reveal" class="reveal brief-card">
        <div class="brief-head">
          <h2 class="brief-title">{{ copy.changelogBrief.title }}</h2>
          <RouterLink to="/changelog" class="text-link">{{ copy.changelogBrief.viewAll }} →</RouterLink>
        </div>
        <ul v-if="brief.length" class="brief-list">
          <li v-for="(line, idx) in brief" :key="idx" v-html="matchMd(line)" />
        </ul>
        <p v-else class="brief-empty">{{ latestRelease ? copy.changelogBrief.error : copy.changelogBrief.loading }}</p>
      </div>
    </section>

    <!-- 下载行动区（新中式金框圆角卡，区别于大红砖块） -->
    <section class="section-wrap block">
      <div ref="reveal" class="reveal cta-panel ny-cta">
        <span class="ny-cta-corner ny-cta-corner-tl" aria-hidden="true" />
        <span class="ny-cta-corner ny-cta-corner-tr" aria-hidden="true" />
        <span class="ny-cta-corner ny-cta-corner-bl" aria-hidden="true" />
        <span class="ny-cta-corner ny-cta-corner-br" aria-hidden="true" />
        <span class="ny-cta-knot ny-cta-knot-left" aria-hidden="true">
          <svg viewBox="0 0 48 120">
            <path d="M24 0 V26" stroke="#c8922a" stroke-width="2" />
            <circle cx="24" cy="28" r="3.5" fill="#d4a236" />
            <g fill="none" stroke="#c8281d" stroke-width="3" stroke-linecap="round">
              <path d="M24 32 L38 46 L24 60 L10 46 Z" />
              <path d="M24 38 L32 46 L24 54 L16 46 Z" />
              <path d="M10 46 L4 40 M38 46 L44 40" />
            </g>
            <circle cx="24" cy="64" r="4" fill="#d4a236" />
            <g stroke="#c8281d" stroke-width="2" stroke-linecap="round">
              <path d="M20 69 L17 104" />
              <path d="M24 69 V110" />
              <path d="M28 69 L31 104" />
            </g>
          </svg>
        </span>
        <span class="ny-cta-knot ny-cta-knot-right" aria-hidden="true">
          <svg viewBox="0 0 48 120">
            <path d="M24 0 V26" stroke="#c8922a" stroke-width="2" />
            <circle cx="24" cy="28" r="3.5" fill="#d4a236" />
            <g fill="none" stroke="#c8281d" stroke-width="3" stroke-linecap="round">
              <path d="M24 32 L38 46 L24 60 L10 46 Z" />
              <path d="M24 38 L32 46 L24 54 L16 46 Z" />
              <path d="M10 46 L4 40 M38 46 L44 40" />
            </g>
            <circle cx="24" cy="64" r="4" fill="#d4a236" />
            <g stroke="#c8281d" stroke-width="2" stroke-linecap="round">
              <path d="M20 69 L17 104" />
              <path d="M24 69 V110" />
              <path d="M28 69 L31 104" />
            </g>
          </svg>
        </span>
        <div class="cta-body">
          <p class="ny-cta-kicker">{{ copy.newYear.ctaKicker }}</p>
          <h2 class="cta-title">{{ copy.cta.title }}</h2>
          <div class="cta-actions">
            <RouterLink to="/download" class="btn-gold btn-lg">
              <span>{{ copy.cta.download }}</span>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </RouterLink>
            <button type="button" class="btn-cta-ghost btn-lg" @click="openWeb">
              {{ copy.cta.web }}
            </button>
            <a class="btn-cta-ghost btn-lg" :href="copy.hero.repoUrl" target="_blank" rel="noopener noreferrer">
              {{ copy.cta.github }}
            </a>
          </div>
        </div>
      </div>
    </section>

    <!-- 鸣谢弹窗（内容保持不变） -->
    <Transition name="fade">
      <div v-if="thanksOpen" class="modal-mask" @click.self="closeThanks">
        <div class="modal-card thanks-card" role="dialog" aria-modal="true" :aria-label="copy.thanks.title">
          <div class="modal-head">
            <h3 class="modal-title">{{ copy.thanks.title }}</h3>
            <button type="button" class="icon-btn" :aria-label="copy.thanks.close" @click="closeThanks">×</button>
          </div>
          <p class="thanks-lede">{{ copy.thanks.lede }}</p>
          <section v-for="g in copy.thanks.groups" :key="g.title" class="thanks-group">
            <h4 class="thanks-group-title">{{ g.title }}</h4>
            <ul class="thanks-list">
              <li v-for="p in g.items" :key="p.name" class="thanks-item">
                <a v-if="p.url" :href="p.url" target="_blank" rel="noopener noreferrer" class="thanks-name">{{ p.name }} ↗</a>
                <span v-else class="thanks-name">{{ p.name }}</span>
                <p class="thanks-desc">{{ p.desc }}</p>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.hero {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: 44px;
  align-items: center;
  padding-top: 52px;
  padding-bottom: 44px;
}

.hero-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  font-size: 12.5px;
  color: var(--text-secondary);
  margin-bottom: 20px;
}

.hero-mini-icon {
  border-radius: 4px;
}

.ver-pill {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-text);
  font-size: 11.5px;
  font-weight: 600;
}

.hero-title {
  margin: 0 0 18px;
  font-size: clamp(32px, 4.2vw, 50px);
  line-height: 1.14;
  letter-spacing: -0.03em;
  font-weight: 700;
  color: var(--text-primary);
}

.hero-title-line {
  display: block;
}

.hero-title-hl {
  color: var(--accent-text);
}

.hero-lede {
  margin: 0 0 28px;
  font-size: 16px;
  line-height: 1.75;
  color: var(--text-secondary);
  max-width: 500px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.btn-lg {
  height: 44px;
  padding: 0 20px;
  font-size: 14px;
  border-radius: var(--radius-md);
}

.btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-weight: 500;
  color: var(--text-secondary);
}

.btn-ghost:hover {
  color: var(--text-primary);
  background: var(--bg-subtle);
}

.hero-run-wrap {
  margin-top: 22px;
  min-height: 24px;
  font-size: 13px;
  color: var(--text-tertiary);
  font-family: 'Cascadia Mono', Consolas, monospace;
}

.hero-run-caret {
  display: inline-block;
  width: 7px;
  height: 14px;
  margin-left: 3px;
  vertical-align: -2px;
  background: var(--accent);
  animation: caret-blink 1s steps(1) infinite;
}

.hero-run-caret.done {
  opacity: 0.55;
}

@keyframes caret-blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.hero-visual {
  min-width: 0;
}

.shot-frame {
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.hero-shot-frame {
  box-shadow: 0 24px 56px -20px rgba(15, 23, 42, 0.2), 0 0 0 1px rgba(15, 23, 42, 0.04);
}

.shot-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
}

.shot-dots {
  display: inline-flex;
  gap: 5px;
}

.shot-dots i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #cbd5e1;
}

.shot-url {
  font-size: 11.5px;
  color: var(--text-tertiary);
}

.shot-img {
  display: block;
  width: 100%;
  height: auto;
}

.shot-caption {
  margin: 12px 0 0;
  font-size: 12.5px;
  color: var(--text-tertiary);
  text-align: center;
}

.block {
  padding-top: 44px;
  padding-bottom: 44px;
}

.section-head {
  margin-bottom: 26px;
}

.section-title {
  margin: 0;
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.feature-card {
  padding: 24px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.feature-card:hover {
  border-color: var(--accent-border);
  box-shadow: var(--shadow-md);
}

.feature-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent-text);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 16px;
}

.feature-title {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}

.feature-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-secondary);
}

.detail-list {
  display: flex;
  flex-direction: column;
  gap: 56px;
}

.detail-row {
  display: grid;
  grid-template-columns: 0.85fr 1.15fr;
  gap: 40px;
  align-items: center;
}

.detail-row.is-flip .detail-copy {
  order: 2;
}

.detail-row.is-flip .detail-shot {
  order: 1;
}

.detail-copy,
.detail-shot {
  min-width: 0;
  margin: 0;
}

.detail-kicker {
  margin: 0 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--accent-text);
}

.detail-title {
  margin: 0 0 14px;
  font-size: 26px;
  line-height: 1.3;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}

.detail-text {
  margin: 0;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-secondary);
}

.quickstart {
  display: grid;
  grid-template-columns: 0.85fr 1.15fr;
  gap: 40px;
  align-items: center;
  padding: 32px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
}

.quickstart-points {
  margin: 18px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14px;
  color: var(--text-secondary);
}

.quickstart-points li {
  position: relative;
  padding-left: 20px;
}

.quickstart-points li::before {
  content: '✓';
  position: absolute;
  left: 0;
  color: var(--accent-text);
  font-weight: 700;
}

.tools-section {
  overflow: hidden;
}

.tools-head {
  display: flex;
  align-items: baseline;
  gap: 14px;
}

.tools-note {
  margin: 0;
  font-size: 13.5px;
  color: var(--text-tertiary);
}

.tools-viewport {
  overflow: hidden;
  cursor: grab;
  mask-image: linear-gradient(to right, transparent, #000 6%, #000 94%, transparent);
  user-select: none;
}

.tools-viewport:active {
  cursor: grabbing;
}

.tools-track {
  display: flex;
  width: max-content;
  will-change: transform;
}

.tools-set {
  display: flex;
  gap: 16px;
  padding-right: 16px;
}

.tool-card {
  width: 268px;
  flex: 0 0 268px;
  padding: 20px 22px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  transition: border-color 150ms ease, transform 150ms ease;
}

.tool-card:hover {
  border-color: var(--accent-border);
  transform: translateY(-2px);
}

.tool-cat {
  display: block;
  font-size: 12px;
  color: var(--text-tertiary);
  margin-bottom: 8px;
}

.tool-name {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
}

.tool-desc {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.brief-card {
  padding: 26px 28px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
}

.brief-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.brief-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.text-link {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--accent-text);
}

.brief-list {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  color: var(--text-secondary);
}

.brief-empty {
  margin: 0;
  font-size: 14px;
  color: var(--text-tertiary);
}

.cta-panel {
  position: relative;
  border-radius: 20px;
  padding: 52px 32px;
  background: var(--accent);
  color: #fff;
  text-align: center;
  overflow: hidden;
}

.cta-title {
  margin: 0 0 26px;
  font-size: 32px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.cta-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}

.btn-cta-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.42);
  color: #fff;
  font-weight: 600;
  transition: background-color 150ms ease;
}

.btn-cta-ghost:hover {
  background: rgba(255, 255, 255, 0.12);
}

.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(15, 23, 42, 0.48);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.modal-card {
  width: min(720px, 100%);
  max-height: 85vh;
  overflow-y: auto;
  padding: 26px 28px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.thanks-lede {
  margin: 12px 0 20px;
  font-size: 14px;
  color: var(--text-secondary);
}

.thanks-group {
  margin-bottom: 18px;
}

.thanks-group-title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.thanks-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.thanks-item {
  padding: 12px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-subtle);
}

.thanks-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-text);
}

.thanks-desc {
  margin: 6px 0 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 150ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 960px) {
  .hero,
  .detail-row,
  .quickstart {
    grid-template-columns: 1fr;
    gap: 28px;
  }

  .detail-row.is-flip .detail-copy {
    order: 1;
  }

  .detail-row.is-flip .detail-shot {
    order: 2;
  }

  .feature-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .feature-grid,
  .thanks-list {
    grid-template-columns: 1fr;
  }

  .quickstart {
    padding: 22px;
  }

  .cta-title {
    font-size: 25px;
  }
}
</style>
