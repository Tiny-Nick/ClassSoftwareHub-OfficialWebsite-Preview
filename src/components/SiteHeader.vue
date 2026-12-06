<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import { copy, locale, toggleLocale } from '../content/copy'
import { publicUrl } from '../utils/assets'

/* 滚动反馈：离开页面顶部时为页头加一层轻阴影，与内容区分层 */
const scrolled = ref(false)

function onScroll() {
  scrolled.value = window.scrollY > 8
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => window.removeEventListener('scroll', onScroll))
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

.lang {
  margin-left: 4px;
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
    background-color var(--dur) linear;
}

.lang:hover {
  color: var(--ink);
  border-color: var(--accent-text);
  background: var(--surface-2);
}

@media (max-width: 720px) {
  .head-row {
    flex-wrap: wrap;
    gap: 8px 18px;
    padding-top: 10px;
    padding-bottom: 10px;
  }

  .mark-sub {
    display: none;
  }

  .nav {
    order: 3;
    width: 100%;
    margin-left: -10px;
    gap: 0;
    flex-wrap: wrap;
  }

  .lnk {
    padding: 6px 10px;
    font-size: 13px;
  }

  .lang {
    margin-left: auto;
  }
}
</style>
