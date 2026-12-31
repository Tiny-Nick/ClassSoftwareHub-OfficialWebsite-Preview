<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { copy, locale, setLocale } from '../content/copy'
import { publicUrl } from '../utils/assets'
import { theme, toggleTheme } from '../composables/useTheme'

const route = useRoute()
const scrolled = ref(false)
const langOpen = ref(false)
const langWrap = ref<HTMLElement | null>(null)
const langBtn = ref<HTMLButtonElement | null>(null)
const langOptions = [
  { value: 'zh', label: '简体中文', short: '简' },
  { value: 'zh-hant', label: '繁體中文', short: '繁' },
  { value: 'en', label: 'English', short: 'EN' },
] as const
const currentLang = computed(
  () => langOptions.find((item) => item.value === locale.value) ?? langOptions[0],
)
let scrollFrame = 0

function chooseLocale(next: (typeof langOptions)[number]['value']): void {
  setLocale(next)
  langOpen.value = false
}

function onDocPointerDown(event: PointerEvent): void {
  if (!langOpen.value) return
  if (langWrap.value && !langWrap.value.contains(event.target as Node)) langOpen.value = false
}

function onDocKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && langOpen.value) {
    langOpen.value = false
    langBtn.value?.focus()
  }
}

function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    const next = window.scrollY > 8
    if (next !== scrolled.value) scrolled.value = next
  })
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  document.addEventListener('pointerdown', onDocPointerDown)
  document.addEventListener('keydown', onDocKeydown)
})
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
  document.removeEventListener('pointerdown', onDocPointerDown)
  document.removeEventListener('keydown', onDocKeydown)
  if (scrollFrame) cancelAnimationFrame(scrollFrame)
})

/* 圆从按钮中心扩散，视线落点就是过渡起点 */
function onToggleTheme(event: MouseEvent): void {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
  toggleTheme({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
}
</script>

<template>
  <header class="site-head" :class="{ scrolled }">
    <div class="wrap head-row">
      <RouterLink :to="{ name: 'home' }" class="mark">
        <img
          class="mark-ico"
          :src="publicUrl('/brand/app-icon.png')"
          alt=""
          width="26"
          height="26"
        />
        <span class="mark-name">{{ copy.app.name }}</span>
        <span class="ny-seal">{{ copy.newYear.sealText }}</span>
        <span class="mark-sub">{{ copy.app.subtitle }}</span>
      </RouterLink>

      <nav class="nav" :aria-label="copy.nav.mainAria">
        <RouterLink :to="{ name: 'home' }" class="lnk" exact-active-class="on">{{ copy.nav.home }}</RouterLink>
        <RouterLink :to="{ name: 'download' }" class="lnk" active-class="on">{{ copy.nav.download }}</RouterLink>
        <RouterLink :to="{ name: 'github' }" class="lnk" active-class="on">{{ copy.nav.github }}</RouterLink>
        <a class="lnk" :class="{ on: route.name === 'docs' }" :href="copy.docsSite.url" rel="noopener"
          >{{ copy.nav.docs }}<span class="lnk-ext" aria-hidden="true">↗</span></a
        >
        <RouterLink :to="{ name: 'changelog' }" class="lnk" active-class="on">{{ copy.nav.changelog }}</RouterLink>
      </nav>

      <div class="head-actions">
        <button
          type="button"
          class="theme"
          :aria-label="theme === 'dark' ? copy.nav.themeToLight : copy.nav.themeToDark"
          :title="theme === 'dark' ? copy.nav.themeToLight : copy.nav.themeToDark"
          @click="onToggleTheme"
        >
          <!-- 图标只做视觉提示：深色下显示太阳（点击回到浅色），浅色下显示月亮 -->
          <svg
            v-if="theme === 'dark'"
            class="theme-ico"
            viewBox="0 0 24 24"
            width="15"
            height="15"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6" />
            <path
              d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
            />
          </svg>
          <svg v-else class="theme-ico" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <path
              d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.7 8.7 0 1 0 10.7 10.7Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linejoin="round"
            />
          </svg>
        </button>

        <div ref="langWrap" class="lang-wrap">
          <button
            ref="langBtn"
            type="button"
            class="lang"
            :aria-label="copy.nav.languageSwitch"
            :title="copy.nav.languageSwitch"
            aria-haspopup="menu"
            :aria-expanded="langOpen"
            @click="langOpen = !langOpen"
          >
            <span>{{ currentLang.short }}</span>
            <svg class="lang-caret" viewBox="0 0 10 6" width="8" height="5" aria-hidden="true">
              <path
                d="M1 1l4 4 4-4"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>

          <div v-if="langOpen" class="lang-menu" role="menu">
            <button
              v-for="item in langOptions"
              :key="item.value"
              type="button"
              class="lang-item"
              :class="{ on: locale === item.value }"
              role="menuitemradio"
              :aria-checked="locale === item.value"
              @click="chooseLocale(item.value)"
            >
              <span>{{ item.label }}</span>
              <span v-if="locale === item.value" class="lang-check" aria-hidden="true">✓</span>
            </button>
          </div>
        </div>

        <a class="qq" :href="copy.nav.qqGroupUrl" target="_blank" rel="noopener">
          {{ copy.nav.qqGroup }}
        </a>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-head {
  border-bottom: 1px solid var(--line);
  background: var(--paper);
  position: sticky;
  top: 0;
  z-index: 20;
  transition: box-shadow var(--dur-fast) var(--ease-out);
}

.site-head.scrolled {
  box-shadow: var(--shadow-1);
}

.head-row {
  display: flex;
  align-items: center;
  gap: 28px;
  padding-top: 12px;
  padding-bottom: 12px;
}

.mark {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.mark-ico {
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  border-radius: 6px;
  display: block;
}

.mark-name {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
}

.mark-sub {
  font-size: 12px;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.lnk {
  font-size: 13.5px;
  color: var(--ink-2);
  padding: 6px 12px;
  border-radius: var(--radius-s);
  white-space: nowrap;
  transition:
    color var(--dur) linear,
    background-color var(--dur) linear;
}

.lnk:hover {
  color: var(--ink);
  background: var(--surface-2);
}

.lnk.on {
  color: var(--ink);
  font-weight: 600;
  background: var(--surface-2);
}

/* 页头外链的跳转提示：与站内导航区分，不额外占位 */
.lnk-ext {
  font-size: 11px;
  margin-left: 2px;
  color: var(--ink-3);
}

.lnk:hover .lnk-ext {
  color: var(--ink-2);
}

/* 右侧操作控件共用同一间距与高度，视觉上成一排 */
.head-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: 4px;
  flex: 0 0 auto;
}

.theme {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
  transition:
    color var(--dur) linear,
    border-color var(--dur) linear,
    background-color var(--dur) linear,
    transform var(--dur-fast) var(--ease-out);
}

.theme:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.theme-ico {
  display: block;
}

.lang {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--ink-2);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  transition:
    color var(--dur) linear,
    border-color var(--dur) linear,
    background-color var(--dur) linear,
    transform var(--dur-fast) var(--ease-out);
}

/* 按压先给一个即时反馈，不必等扩散动画起步 */
.theme:active,
.lang:active {
  transform: scale(0.92);
}

.lang:hover,
.lang[aria-expanded='true'] {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.lang-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.lang-caret {
  display: block;
  transition: transform var(--dur) var(--ease-out);
}

.lang[aria-expanded='true'] .lang-caret {
  transform: rotate(180deg);
}

/* 语言下拉：列出可选语言，点选后立即切换 */
.lang-menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 148px;
  padding: 5px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-m);
  background: var(--surface);
  box-shadow: var(--shadow-2);
}

.lang-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--ink-2);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color var(--dur) linear,
    background-color var(--dur) linear;
}

.lang-item:hover {
  color: var(--ink);
  background: var(--surface-2);
}

.lang-item.on {
  color: var(--ink);
  font-weight: 600;
  background: var(--surface-2);
}

.lang-check {
  color: var(--accent-text);
  font-size: 12px;
}

/* 页头最右侧的 QQ 群入口：与切换按钮同高同间距 */
.qq {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 30px;
  padding: 0 11px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  background: transparent;
  color: var(--ink-2);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  flex: 0 0 auto;
  transition:
    color var(--dur) linear,
    border-color var(--dur) linear,
    background-color var(--dur) linear,
    transform var(--dur-fast) var(--ease-out);
}

.qq:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.qq:active {
  transform: scale(0.92);
}

@media (max-width: 1080px) {
  .head-row {
    gap: 18px;
  }

  .lnk {
    padding: 6px 10px;
  }
}

@media (max-width: 900px) {
  .mark-sub {
    display: none;
  }
}

@media (max-width: 820px) {
  .head-row {
    flex-wrap: wrap;
    gap: 4px 10px;
    padding-top: 8px;
    padding-bottom: 4px;
  }

  .mark-sub {
    display: none;
  }

  .mark-ico {
    width: 24px;
    height: 24px;
    flex-basis: 24px;
  }

  .mark-name {
    font-size: 15px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .nav {
    order: 3;
    width: calc(100% + 12px);
    margin-left: -6px;
    gap: 0;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .nav::-webkit-scrollbar {
    display: none;
  }

  .lnk {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 7px 9px;
    font-size: 12.5px;
    flex: 0 0 auto;
  }

  .head-actions {
    margin-left: auto;
    gap: 8px;
  }

  .theme {
    width: 32px;
    height: 32px;
  }

  .lang,
  .qq {
    height: 32px;
  }

  .lang {
    padding: 0 8px;
  }

  .qq {
    padding: 0 8px;
    font-size: 12px;
  }

  /* 滚下去以后页头收紧一层，把画面还给内容 */
  .scrolled .head-row {
    padding-top: 6px;
    padding-bottom: 2px;
    gap: 2px 12px;
  }

  .scrolled .lnk {
    padding-top: 5px;
    padding-bottom: 5px;
  }
}

@media (max-width: 380px) {
  .head-row {
    gap: 4px 6px;
  }

  .mark {
    flex: 1 1 auto;
    gap: 8px;
    min-width: 0;
  }

  .mark-ico {
    width: 22px;
    height: 22px;
    flex-basis: 22px;
  }

  .mark-name {
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .head-actions {
    gap: 6px;
  }

  .theme {
    width: 30px;
    height: 30px;
    flex: 0 0 30px;
  }

  .lang,
  .qq {
    height: 30px;
  }

  .lang {
    padding: 0 6px;
  }

  .qq {
    padding: 0 6px;
    font-size: 11px;
  }

  .nav {
    width: calc(100% + 8px);
    margin-left: -4px;
  }

  .lnk {
    padding: 7px 8px;
    font-size: 12px;
  }
}

@media (max-width: 340px) {
  .mark-name {
    font-size: 13px;
  }

  .qq {
    padding: 0 5px;
    font-size: 10.5px;
  }
}
</style>
