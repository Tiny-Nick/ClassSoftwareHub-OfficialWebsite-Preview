<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { copy, locale, toggleLocale } from '../content/copy'
import { publicUrl } from '../utils/assets'
import { theme, toggleTheme } from '../composables/useTheme'
import { glassOn, toggleGlass } from '../glass/setting'

/* 玻璃开关的提示文案：跟着当前语言走，不额外占 copy 的键 */
const glassLabel = computed(() => {
  if (locale.value === 'zh') return glassOn.value ? '关闭液态玻璃' : '开启液态玻璃'
  return glassOn.value ? 'Turn off liquid glass' : 'Turn on liquid glass'
})

const scrolled = ref(false)
let scrollFrame = 0

function onScroll() {
  if (scrollFrame) return
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0
    const next = window.scrollY > 8
    if (next !== scrolled.value) scrolled.value = next
  })
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => {
  window.removeEventListener('scroll', onScroll)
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
        <span class="mark-sub">{{ copy.app.subtitle }}</span>
      </RouterLink>

      <nav class="nav" :aria-label="copy.nav.mainAria">
        <RouterLink :to="{ name: 'home' }" class="lnk">{{ copy.nav.home }}</RouterLink>
        <RouterLink :to="{ name: 'download' }" class="lnk">{{ copy.nav.download }}</RouterLink>
        <RouterLink :to="{ name: 'github' }" class="lnk">{{ copy.nav.github }}</RouterLink>
        <a class="lnk" :href="copy.docsSite.url" rel="noopener"
          >{{ copy.nav.docs }}<span class="lnk-ext" aria-hidden="true">↗</span></a
        >
        <RouterLink :to="{ name: 'changelog' }" class="lnk">{{ copy.nav.changelog }}</RouterLink>
      </nav>

      <button
        type="button"
        class="glass-toggle"
        :class="{ on: glassOn }"
        :aria-pressed="glassOn"
        :aria-label="glassLabel"
        :title="glassLabel"
        @click="toggleGlass"
      >
        <!-- 水滴：实心表示液态玻璃开着，描边表示关掉 -->
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path
            d="M12 3.1c3.2 3.7 5.9 6.5 5.9 9.6a5.9 5.9 0 0 1-11.8 0c0-3.1 2.7-5.9 5.9-9.6Z"
            :fill="glassOn ? 'currentColor' : 'none'"
            fill-opacity="0.18"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linejoin="round"
          />
        </svg>
      </button>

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

      <button
        type="button"
        class="lang"
        :aria-label="locale === 'zh' ? copy.nav.switchToEnglish : copy.nav.switchToChinese"
        :title="locale === 'zh' ? copy.nav.switchToEnglish : copy.nav.switchToChinese"
        @click="toggleLocale"
      >
        {{ locale === 'zh' ? 'EN' : '中' }}
      </button>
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

/* 液态玻璃开关：和主题按钮同尺寸，开着时用水滴实心 + 品牌色点一下 */
.glass-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  margin-left: 4px;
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

.glass-toggle:active {
  transform: scale(0.92);
}

.glass-toggle:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

.glass-toggle.on {
  color: var(--accent-text);
  border-color: color-mix(in srgb, var(--accent) 55%, transparent);
  background: color-mix(in srgb, var(--accent) 14%, transparent);
}

.theme {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  margin-left: 4px;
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

/* 按压先给一个即时反馈，不必等扩散动画起步 */
.theme:active {
  transform: scale(0.92);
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
  margin-left: 8px;
  padding: 5px 9px;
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
.theme:active {
  transform: scale(0.92);
}

.lang:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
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

@media (max-width: 720px) {
  .head-row {
    flex-wrap: wrap;
    gap: 4px 14px;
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

  .glass-toggle,
  .theme {
    width: 32px;
    height: 32px;
  }

  .glass-toggle {
    margin-left: auto;
  }

  .glass-toggle + .theme {
    margin-left: 2px;
  }
}

@media (max-width: 720px) {
  .lang {
    margin-left: 2px;
    padding: 6px 8px;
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
    gap: 4px 8px;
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

  .glass-toggle,
  .theme {
    width: 30px;
    height: 30px;
    flex: 0 0 30px;
  }

  .lang {
    margin-left: 0;
    padding: 5px 7px;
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
</style>
