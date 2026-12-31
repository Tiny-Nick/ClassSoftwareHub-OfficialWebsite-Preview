<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import iconUrl from '../assets/icon.png'
import { copy, locale, locales, setLocale, type Locale } from '../content/copy'
import { theme, toggleTheme } from '../composables/useTheme'

interface WebLine {
  label: string
  url: string
  host: string
}

const route = useRoute()
const router = useRouter()
const menuOpen = ref(false)
const langOpen = ref(false)
const webOpen = ref(false)
const scrolled = ref(false)
const langRef = ref<HTMLElement | null>(null)
const webRef = ref<HTMLElement | null>(null)
const langBtnRef = ref<HTMLButtonElement | null>(null)

const activePath = computed(() => (route.path === '/docs' ? '/docs' : route.path))

/* 网页版多线路 */
function webLine(): WebLine {
  return Math.random() < 0.5 ? copy.web.lines[0] : copy.web.lines[1]
}

function openWeb(): void {
  const line = webLine()
  window.open(line.url, '_blank', 'noopener,noreferrer')
}

function webGo(line: WebLine): void {
  webOpen.value = false
  window.open(line.url, '_blank', 'noopener,noreferrer')
}

function webCopy(line: WebLine, ev: MouseEvent): void {
  ev.preventDefault()
  ev.stopPropagation()
  navigator.clipboard?.writeText(line.url).catch(() => {})
}

const navLinks = computed(() => [
  { label: copy.nav.home, to: '/' },
  { label: copy.nav.download, to: '/download' },
  { label: copy.nav.changelog, to: '/changelog' },
  { label: copy.nav.docs, to: '/docs' },
  { label: copy.nav.github, to: '/github' },
])

function linkClass(to: string): string {
  if (to === '/') {
    return activePath.value === '/' ? 'is-active' : ''
  }
  return activePath.value.startsWith(to) ? 'is-active' : ''
}

function closeMenus(): void {
  menuOpen.value = false
  langOpen.value = false
  webOpen.value = false
}

function onScroll(): void {
  scrolled.value = window.scrollY > 8
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    langOpen.value = false
    webOpen.value = false
    menuOpen.value = false
    langBtnRef.value?.focus()
  }
}

function onPointerDown(e: PointerEvent): void {
  const target = e.target as Node | null
  if (!target) return
  if (langOpen.value && langRef.value && !langRef.value.contains(target)) {
    langOpen.value = false
  }
  if (webOpen.value && webRef.value && !webRef.value.contains(target)) {
    webOpen.value = false
  }
}

function pickLocale(next: Locale): void {
  setLocale(next)
  langOpen.value = false
}

function go(href: string): void {
  closeMenus()
  if (href.startsWith('/#')) {
    const id = href.slice(2)
    router.push({ path: '/', hash: `#${id}` })
  } else {
    router.push(href)
  }
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('pointerdown', onPointerDown)
  onScroll()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('pointerdown', onPointerDown)
})
</script>

<template>
  <header class="site-header" :class="{ 'is-scrolled': scrolled }">
    <div class="header-inner">
      <RouterLink to="/" class="brand" :aria-label="copy.app.name" @click="closeMenus">
        <img class="brand-icon" :src="iconUrl" :alt="copy.hero.iconAlt" width="28" height="28" />
        <span class="brand-text">{{ copy.app.name }}</span>
        <span class="ny-seal">{{ copy.newYear.sealText }}</span>
      </RouterLink>

      <nav class="desktop-nav" :aria-label="copy.nav.mainAria">
        <RouterLink
          v-for="item in navLinks"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :class="linkClass(item.to)"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="header-actions">
        <a
          class="qq-group-btn"
          :href="copy.nav.qqGroupUrl"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="copy.nav.qqGroup"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <path d="M17 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
            <circle cx="10" cy="7.5" r="3.5" />
            <path d="M21 20v-1.5a4 4 0 0 0-2.7-3.8" />
            <path d="M15.5 4.3a3.5 3.5 0 0 1 0 6.4" />
          </svg>
          <span class="qq-group-label">{{ copy.nav.qqGroup }}</span>
        </a>

        <!-- 语言下拉：点击按钮展开，选择后切换 -->
        <div ref="langRef" class="lang-dropdown">
          <button
            ref="langBtnRef"
            type="button"
            class="ghost-btn lang-trigger"
            aria-haspopup="menu"
            :aria-expanded="langOpen"
            :aria-label="copy.nav.languageSwitch"
            @click="langOpen = !langOpen; webOpen = false"
          >
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="10" cy="10" r="7.2" />
              <ellipse cx="10" cy="10" rx="3.2" ry="7.2" />
              <path d="M3 10h14" />
            </svg>
            <span class="lang-current">{{ locales.find((l) => l.value === locale)?.label }}</span>
            <svg class="chev" :class="{ up: langOpen }" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 4.5l3 3 3-3" />
            </svg>
          </button>
          <Transition name="pop">
            <div v-if="langOpen" class="lang-menu" role="menu" :aria-label="copy.nav.languageSwitch">
              <button
                v-for="item in locales"
                :key="item.value"
                type="button"
                role="menuitemradio"
                :aria-checked="locale === item.value"
                class="lang-item"
                :class="{ active: locale === item.value }"
                @click="pickLocale(item.value)"
              >
                <span>{{ item.label }}</span>
                <svg v-if="locale === item.value" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 7.2l2.6 2.6L11 4.4" />
                </svg>
              </button>
            </div>
          </Transition>
        </div>

        <button type="button" class="icon-btn" :aria-label="theme === 'dark' ? copy.nav.themeToLight : copy.nav.themeToDark" :title="theme === 'dark' ? copy.nav.themeToLight : copy.nav.themeToDark" @click="toggleTheme">
          <svg v-if="theme === 'dark'" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
            <circle cx="10" cy="10" r="3.6" />
            <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M15.3 4.7l-1.4 1.4M6.1 13.9l-1.4 1.4" />
          </svg>
          <svg v-else viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16.2 12.2A6.8 6.8 0 0 1 7.8 3.8a6.8 6.8 0 1 0 8.4 8.4z" />
          </svg>
        </button>

        <div ref="webRef" class="web-dropdown">
          <button type="button" class="web-btn" aria-haspopup="true" :aria-expanded="webOpen" @click="webOpen = !webOpen; langOpen = false">
            <span>{{ copy.hero.webAction }}</span>
            <svg class="chev" :class="{ up: webOpen }" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 4.5l3 3 3-3" />
            </svg>
          </button>
          <Transition name="pop">
            <div v-if="webOpen" class="web-menu" role="menu">
              <p class="web-menu-hint">{{ copy.web.lines[0].label }} / {{ copy.web.lines[1].label }}</p>
              <div v-for="line in copy.web.lines" :key="line.label" class="web-line-row">
                <button type="button" class="web-line-btn" role="menuitem" @click="webGo(line)">
                  <span class="web-line-label">{{ line.label }}</span>
                  <span class="web-line-host">{{ line.host }}</span>
                </button>
                <button type="button" class="web-copy-btn" aria-label="Copy link" title="Copy" @click="webCopy(line, $event)">
                  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4">
                    <rect x="5" y="5" width="8" height="8" rx="1.5" />
                    <path d="M11 5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5.5A1.5 1.5 0 0 0 4 11h1" />
                  </svg>
                </button>
              </div>
            </div>
          </Transition>
        </div>

        <button type="button" class="icon-btn menu-toggle" :aria-expanded="menuOpen" aria-label="Menu" @click="menuOpen = !menuOpen; langOpen = false">
          <svg v-if="!menuOpen" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
            <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />
          </svg>
          <svg v-else viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
    </div>

    <Transition name="drop">
      <nav v-if="menuOpen" class="mobile-nav" :aria-label="copy.nav.mainAria">
        <button v-for="item in navLinks" :key="item.to" type="button" class="mobile-link" :class="linkClass(item.to)" @click="go(item.to)">
          {{ item.label }}
        </button>
        <div class="mobile-web-links">
          <button v-for="line in copy.web.lines" :key="line.label" type="button" class="mobile-web-btn" @click="webGo(line)">
            {{ copy.hero.webAction }} · {{ line.label }}
          </button>
        </div>
        <a class="mobile-link" :href="copy.nav.qqGroupUrl" target="_blank" rel="noopener noreferrer" @click="closeMenus">
          {{ copy.nav.qqGroup }}
        </a>
        <div class="mobile-langs">
          <button v-for="item in locales" :key="item.value" type="button" class="lang-chip" :class="{ active: locale === item.value }" @click="pickLocale(item.value)">
            {{ item.label }}
          </button>
        </div>
      </nav>
    </Transition>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border-subtle);
  transition: box-shadow 160ms ease, background-color 160ms ease;
}

.site-header.is-scrolled {
  box-shadow: var(--shadow-sm);
}

.header-inner {
  max-width: var(--page-max);
  margin: 0 auto;
  padding: 0 24px;
  height: 60px;
  display: flex;
  align-items: center;
  gap: 24px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text-primary);
  flex-shrink: 0;
}

.brand-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  box-shadow: var(--icon-ring);
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-right: auto;
}

.nav-link {
  padding: 6px 11px;
  border-radius: var(--radius-sm);
  font-size: 13.5px;
  font-weight: 500;
  color: var(--text-secondary);
  transition: background-color 120ms linear, color 120ms linear;
}

.nav-link:hover {
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.nav-link.is-active {
  color: var(--accent-text);
  font-weight: 600;
  background: var(--accent-soft);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.qq-group-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 120ms linear, color 120ms linear, border-color 120ms linear;
}

.qq-group-btn:hover {
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.ghost-btn,
.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 500;
  transition: background-color 120ms linear, color 120ms linear;
}

.ghost-btn {
  padding: 0 10px;
}

.icon-btn {
  width: 32px;
}

.ghost-btn:hover,
.icon-btn:hover {
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.chev {
  transition: transform 150ms ease;
}

.chev.up {
  transform: rotate(180deg);
}

.lang-dropdown,
.web-dropdown {
  position: relative;
}

.lang-menu,
.web-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 168px;
  padding: 5px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-default);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-md);
  z-index: 30;
}

.lang-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-primary);
  text-align: left;
}

.lang-item:hover {
  background: var(--bg-subtle);
}

.lang-item.active {
  color: var(--accent-text);
  font-weight: 600;
}

.web-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  transition: background-color 120ms linear;
}

.web-btn:hover {
  background: var(--accent-hover);
}

.web-menu {
  width: 244px;
  padding: 6px;
}

.web-menu-hint {
  margin: 2px 6px 6px;
  font-size: 11.5px;
  color: var(--text-tertiary);
}

.web-line-row {
  display: flex;
  align-items: center;
  gap: 4px;
}

.web-line-btn {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 7px 9px;
  border-radius: var(--radius-sm);
  text-align: left;
}

.web-line-btn:hover {
  background: var(--bg-subtle);
}

.web-line-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.web-line-host {
  font-size: 11.5px;
  color: var(--text-tertiary);
}

.web-copy-btn {
  width: 30px;
  height: 30px;
  border-radius: var(--radius-sm);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}

.web-copy-btn:hover {
  background: var(--bg-subtle);
  color: var(--text-primary);
}

.menu-toggle {
  display: none;
}

.mobile-nav {
  display: none;
}

.pop-enter-active,
.pop-leave-active {
  transition: opacity 130ms ease, transform 130ms ease;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 960px) {
  .desktop-nav {
    display: none;
  }

  .header-actions {
    margin-left: auto;
  }

  .qq-group-label {
    display: none;
  }

  .qq-group-btn {
    width: 32px;
    padding: 0;
    justify-content: center;
  }

  .menu-toggle {
    display: inline-flex;
  }

  .mobile-nav {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 20px 14px;
    border-top: 1px solid var(--border-subtle);
    background: var(--bg-elevated);
  }

  .mobile-link {
    text-align: left;
    padding: 9px 10px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    color: var(--text-primary);
  }

  .mobile-link:hover {
    background: var(--bg-subtle);
  }

  .mobile-link.is-active {
    background: var(--accent-soft);
    color: var(--accent-text);
    font-weight: 600;
  }

  .mobile-web-links {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 6px;
  }

  .mobile-web-btn {
    padding: 9px 10px;
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: #fff;
    font-size: 13px;
    font-weight: 600;
  }

  .mobile-langs {
    display: flex;
    gap: 6px;
    margin-top: 8px;
  }

  .lang-chip {
    padding: 5px 12px;
    border-radius: 999px;
    border: 1px solid var(--border-default);
    font-size: 12px;
    color: var(--text-secondary);
  }

  .lang-chip.active {
    border-color: var(--accent);
    color: var(--accent-text);
    background: var(--accent-soft);
  }
}

@media (max-width: 560px) {
  .header-inner {
    padding: 0 14px;
    gap: 10px;
  }

  .brand-text {
    font-size: 14px;
  }

  .lang-trigger {
    padding: 0 6px;
  }

  .lang-current,
  .web-btn .chev {
    display: none;
  }
}
</style>
